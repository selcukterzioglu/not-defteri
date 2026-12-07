// Güncelleme: GitHub'daki son yayın denetlenir; onaylanınca paket indirilip doğrulanır ve
// program dosyaları yerinde değiştirilir. Veri klasörüne (".veri") hiç dokunulmaz.
package main

import (
	"archive/zip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Derlerken verilir (-X main.surum=1.2.3). Boşsa güncelleme kapalıdır.
var surum string

const (
	yayinAdresi    = "https://api.github.com/repos/selcukterzioglu/not-defteri/releases/latest"
	indirmeOneki   = "https://github.com/selcukterzioglu/not-defteri/releases/download/"
	windowsDosyasi = "Not Defteri.exe"
	linuxDosyasi   = "Not Defteri (Linux).com"
	enBuyukPaket   = 200 << 20 // indirilen ve açılan toplam için sınır
	beklemeSiniri  = time.Minute
)

var paketAdi = regexp.MustCompile(`^Not-Defteri-\d+\.\d+\.\d+\.zip$`)

// Denetim sıklığı → iki denetim arasındaki en kısa süre.
var araliklar = map[string]time.Duration{"acilis": 0, "gunluk": 24 * time.Hour, "haftalik": 7 * 24 * time.Hour, "kapali": -1}

type yayin struct {
	Surum string `json:"surum"`
	Boyut int64  `json:"boyut"`
	adres string
	ozet  string // sha256, onaltılık
}

type ayar struct {
	Aralik     string    `json:"aralik"`
	SonDenetim time.Time `json:"sonDenetim"`
	Bekleyen   string    `json:"bekleyen,omitempty"` // bulunup henüz kurulmamış sürüm
}

type ilerleme struct {
	Asama   string `json:"asama"` // "", indiriliyor, dogrulaniyor, kopyalaniyor, bitti, hata
	Yapilan int64  `json:"yapilan"`
	Toplam  int64  `json:"toplam"`
	Hata    string `json:"hata,omitempty"`
}

type guncelleyici struct {
	klasor  string // program dosyalarının ana klasörü
	surum   string
	adres   string // son yayını soran adres
	onek    string // paketin indirilebileceği adres başı
	istemci *http.Client

	kilit sync.Mutex
	yeni  *yayin
	durum ilerleme
}

func yeniGuncelleyici(klasor string) *guncelleyici {
	return &guncelleyici{klasor: klasor, surum: surum, adres: yayinAdresi, onek: indirmeOneki, istemci: &http.Client{}}
}

func (g *guncelleyici) calisma() string { return filepath.Join(g.klasor, ".guncelleme") }

// Önceki güncellemeden kalan indirme ve eski dosyalar. Silinemeyen sonraki açılışta silinir.
func (g *guncelleyici) temizle() { os.RemoveAll(g.calisma()) }

// "1.10.0" > "1.9.0". Sürüm biçiminde olmayan hiçbir şey yeni sayılmaz.
func dahaYeni(aday, eldeki string) bool {
	coz := func(s string) (n [3]int, tamam bool) {
		p := strings.Split(s, ".")
		if len(p) != 3 {
			return n, false
		}
		for i := range p {
			v, err := strconv.Atoi(p[i])
			if err != nil || v < 0 {
				return n, false
			}
			n[i] = v
		}
		return n, true
	}
	a, ok1 := coz(aday)
	b, ok2 := coz(eldeki)
	if !ok1 || !ok2 {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return a[i] > b[i]
		}
	}
	return false
}

func (g *guncelleyici) getir(ctx context.Context, adres string) (*http.Response, error) {
	istek, err := http.NewRequestWithContext(ctx, http.MethodGet, adres, nil)
	if err != nil {
		return nil, err
	}
	istek.Header.Set("User-Agent", "Not-Defteri")
	yanit, err := g.istemci.Do(istek)
	if err != nil {
		return nil, errors.New("internete bağlanılamadı")
	}
	if yanit.StatusCode != http.StatusOK {
		yanit.Body.Close()
		return nil, fmt.Errorf("sunucu yanıtı: %d", yanit.StatusCode)
	}
	return yanit, nil
}

// Son yayın bu programdan yeniyse döner, değilse nil.
func (g *guncelleyici) sonYayin() (*yayin, error) {
	ctx, bitir := context.WithTimeout(context.Background(), 10*time.Second)
	defer bitir()
	yanit, err := g.getir(ctx, g.adres)
	if err != nil {
		return nil, err
	}
	defer yanit.Body.Close()
	var y struct {
		Etiket   string `json:"tag_name"`
		Dosyalar []struct {
			Ad    string `json:"name"`
			Adres string `json:"browser_download_url"`
			Boyut int64  `json:"size"`
			Ozet  string `json:"digest"`
		} `json:"assets"`
	}
	if err := json.NewDecoder(io.LimitReader(yanit.Body, 1<<20)).Decode(&y); err != nil {
		return nil, errors.New("yayın bilgisi okunamadı")
	}
	s := strings.TrimPrefix(y.Etiket, "v")
	if !dahaYeni(s, g.surum) {
		return nil, nil
	}
	for _, d := range y.Dosyalar {
		ozet, sha := strings.CutPrefix(d.Ozet, "sha256:")
		if paketAdi.MatchString(d.Ad) && sha && strings.HasPrefix(d.Adres, g.onek) && d.Boyut > 0 && d.Boyut <= enBuyukPaket {
			return &yayin{Surum: s, Boyut: d.Boyut, adres: d.Adres, ozet: ozet}, nil
		}
	}
	return nil, fmt.Errorf("%s sürümünün güncelleme paketi bulunamadı", s)
}

// Okunan baytları sayar; uzun süre veri gelmezse indirme kesilir.
type sayac struct {
	g      *guncelleyici
	saat   *time.Timer
	kaynak io.Reader
}

func (s sayac) Read(p []byte) (int, error) {
	n, err := s.kaynak.Read(p)
	if s.saat != nil {
		s.saat.Reset(beklemeSiniri)
	}
	s.g.kilit.Lock()
	s.g.durum.Yapilan += int64(n)
	s.g.kilit.Unlock()
	return n, err
}

func (g *guncelleyici) asama(ad string, toplam int64) {
	g.kilit.Lock()
	defer g.kilit.Unlock()
	g.durum = ilerleme{Asama: ad, Toplam: toplam}
}

func (g *guncelleyici) ilerlemeOku() ilerleme {
	g.kilit.Lock()
	defer g.kilit.Unlock()
	return g.durum
}

func (g *guncelleyici) indir(y *yayin, hedef string) error {
	g.asama("indiriliyor", y.Boyut)
	ctx, kes := context.WithCancel(context.Background())
	defer kes()
	saat := time.AfterFunc(beklemeSiniri, kes)
	defer saat.Stop()
	yanit, err := g.getir(ctx, y.adres)
	if err != nil {
		return err
	}
	defer yanit.Body.Close()
	dosya, err := os.Create(hedef)
	if err != nil {
		return err
	}
	defer dosya.Close()
	ozet := sha256.New()
	n, err := io.Copy(io.MultiWriter(dosya, ozet), sayac{g, saat, io.LimitReader(yanit.Body, y.Boyut+1)})
	if err != nil {
		return fmt.Errorf("indirme yarıda kaldı: %w", err)
	}
	g.asama("dogrulaniyor", 0)
	if n != y.Boyut || hex.EncodeToString(ozet.Sum(nil)) != y.ozet {
		return errors.New("indirilen dosya doğrulanamadı")
	}
	return dosya.Close()
}

// Paketteki program dosyaları: klasör içindeki yol → zip girdisi. Gizli dosyalar ve veri
// klasörü, pakette yanlışlıkla bulunsa bile alınmaz.
func paketDosyalari(z *zip.Reader) (map[string]*zip.File, int64, error) {
	onek, bulundu := "", false
	for _, f := range z.File {
		if path.Base(f.Name) == windowsDosyasi {
			onek, bulundu = strings.TrimSuffix(f.Name, windowsDosyasi), true
		}
	}
	liste := map[string]*zip.File{}
	var toplam int64
	for _, f := range z.File {
		yol, icinde := strings.CutPrefix(f.Name, onek)
		if !icinde || yol == "" || f.FileInfo().IsDir() {
			continue
		}
		if !filepath.IsLocal(yol) || strings.Contains(yol, `\`) {
			return nil, 0, errors.New("pakette geçersiz dosya yolu")
		}
		atla := false
		for _, parca := range strings.Split(yol, "/") {
			if strings.HasPrefix(parca, ".") || strings.EqualFold(parca, "veri") {
				atla = true
			}
		}
		if atla {
			continue
		}
		if f.UncompressedSize64 > enBuyukPaket {
			return nil, 0, errors.New("paket beklenenden büyük")
		}
		liste[yol] = f
		toplam += int64(f.UncompressedSize64)
	}
	if !bulundu || liste[windowsDosyasi] == nil || liste[linuxDosyasi] == nil || toplam > enBuyukPaket {
		return nil, 0, errors.New("paket Not Defteri programını içermiyor")
	}
	return liste, toplam, nil
}

func (g *guncelleyici) ac(f *zip.File, hedef string) error {
	if err := os.MkdirAll(filepath.Dir(hedef), 0o755); err != nil {
		return err
	}
	kaynak, err := f.Open()
	if err != nil {
		return err
	}
	defer kaynak.Close()
	dosya, err := os.OpenFile(hedef, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o755)
	if err != nil {
		return err
	}
	// Boyut ve CRC uyuşmazlığını zip okuyucusu hata olarak bildirir
	_, err = io.Copy(dosya, sayac{g: g, kaynak: kaynak})
	if err == nil {
		err = dosya.Sync()
	}
	if kapanis := dosya.Close(); err == nil {
		err = kapanis
	}
	return err
}

// Eski dosyalar kenara alınır (çalışan program silinemez ama taşınabilir), yenileri yerine
// konur. Herhangi biri olmazsa hepsi eski hâline döner.
func degistir(klasor, yeni, eski string, yollar []string) (err error) {
	var geri []func()
	defer func() {
		if err != nil {
			for i := len(geri) - 1; i >= 0; i-- {
				geri[i]()
			}
		}
	}()
	for _, yol := range yollar {
		hedef, saklanan, gelen := filepath.Join(klasor, yol), filepath.Join(eski, yol), filepath.Join(yeni, yol)
		for _, k := range []string{filepath.Dir(hedef), filepath.Dir(saklanan)} {
			if err = os.MkdirAll(k, 0o755); err != nil {
				return err
			}
		}
		switch err = os.Rename(hedef, saklanan); {
		case err == nil:
			geri = append(geri, func() { os.Rename(saklanan, hedef) })
		case !errors.Is(err, fs.ErrNotExist):
			return err
		}
		if err = os.Rename(gelen, hedef); err != nil {
			return err
		}
		geri = append(geri, func() { os.Remove(hedef) })
	}
	return nil
}

// yazmaKilidi: dosyalar değiştirilirken program kapanmasın.
func (g *guncelleyici) kur(y *yayin, yazmaKilidi sync.Locker) error {
	g.temizle()
	calisma := g.calisma()
	if err := os.MkdirAll(calisma, 0o755); err != nil {
		return fmt.Errorf("klasöre yazılamıyor: %w", err)
	}
	gizle(calisma)
	paket := filepath.Join(calisma, "paket.zip")
	if err := g.indir(y, paket); err != nil {
		return err
	}
	z, err := zip.OpenReader(paket)
	if err != nil {
		return errors.New("indirilen paket açılamadı")
	}
	defer z.Close()
	dosyalar, toplam, err := paketDosyalari(&z.Reader)
	if err != nil {
		return err
	}
	g.asama("kopyalaniyor", toplam)
	yeni := filepath.Join(calisma, "yeni")
	var yollar []string
	for yol, f := range dosyalar {
		if err := g.ac(f, filepath.Join(yeni, yol)); err != nil {
			return fmt.Errorf("dosya yazılamadı (bellek dolu olabilir): %w", err)
		}
		yollar = append(yollar, yol)
	}
	yazmaKilidi.Lock()
	defer yazmaKilidi.Unlock()
	if err := degistir(g.klasor, yeni, filepath.Join(calisma, "eski"), yollar); err != nil {
		return fmt.Errorf("program dosyaları değiştirilemedi: %w", err)
	}
	return nil
}

func (s *sunucu) ayarDosyasi() string { return filepath.Join(s.veri, ".guncelleme.json") }

func (s *sunucu) ayarOku() ayar {
	var a ayar
	if icerik, err := os.ReadFile(s.ayarDosyasi()); err == nil {
		json.Unmarshal(icerik, &a)
	}
	if _, gecerli := araliklar[a.Aralik]; !gecerli {
		a.Aralik = "acilis"
	}
	return a
}

func (s *sunucu) ayarYaz(a ayar) {
	icerik, _ := json.Marshal(a)
	s.kilit.Lock()
	defer s.kilit.Unlock()
	if err := guvenliYaz(s.ayarDosyasi(), icerik); err != nil {
		fmt.Println("Güncelleme ayarı yazılamadı:", err)
	}
}

// Bekleyen bir sürüm varsa süre dolmadan da yeniden sorulur: kurulana kadar her açılışta hatırlatılır.
func denetimZamani(a ayar, surum string, an time.Time) bool {
	ara := araliklar[a.Aralik]
	if ara < 0 {
		return false
	}
	gecen := an.Sub(a.SonDenetim)
	// Saati geri alınmış bilgisayarda denetim sonsuza dek ertelenmesin
	return dahaYeni(a.Bekleyen, surum) || gecen >= ara || gecen < 0
}

func (s *sunucu) guncellemeIstegi(w http.ResponseWriter, r *http.Request, istek string) {
	g := s.guncel
	if g == nil || g.surum == "" {
		w.WriteHeader(http.StatusNotFound)
		return
	}
	yanitla := func(v any) {
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		json.NewEncoder(w).Encode(v)
	}
	bilgi := func(a ayar, yeni *yayin, hata error) {
		v := struct {
			Surum      string    `json:"surum"`
			Aralik     string    `json:"aralik"`
			SonDenetim time.Time `json:"sonDenetim"`
			Yeni       *yayin    `json:"yeni"`
			Hata       string    `json:"hata,omitempty"`
		}{Surum: g.surum, Aralik: a.Aralik, SonDenetim: a.SonDenetim, Yeni: yeni}
		if hata != nil {
			v.Hata = hata.Error()
		}
		yanitla(v)
	}
	switch {
	case istek == "" && r.Method == http.MethodGet:
		bilgi(s.ayarOku(), nil, nil)
	case istek == "ayar" && r.Method == http.MethodPut:
		var gelen ayar
		if json.NewDecoder(io.LimitReader(r.Body, 1024)).Decode(&gelen) != nil {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		if _, gecerli := araliklar[gelen.Aralik]; !gecerli {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		a := s.ayarOku()
		a.Aralik = gelen.Aralik
		s.ayarYaz(a)
		w.WriteHeader(http.StatusNoContent)
	case istek == "denetle" && r.Method == http.MethodPost:
		a := s.ayarOku()
		if r.URL.Query().Get("zorla") == "" && !denetimZamani(a, g.surum, time.Now()) {
			bilgi(a, nil, nil)
			return
		}
		yeni, err := g.sonYayin()
		if err == nil {
			a.SonDenetim, a.Bekleyen = time.Now(), ""
			if yeni != nil {
				a.Bekleyen = yeni.Surum
				g.kilit.Lock()
				g.yeni = yeni
				g.kilit.Unlock()
			}
			s.ayarYaz(a)
		}
		bilgi(a, yeni, err)
	case istek == "kur" && r.Method == http.MethodPost:
		g.kilit.Lock()
		defer g.kilit.Unlock()
		switch g.durum.Asama {
		case "", "hata":
		default: // zaten sürüyor ya da bitti
			w.WriteHeader(http.StatusAccepted)
			return
		}
		y := g.yeni
		if y == nil {
			w.WriteHeader(http.StatusConflict)
			return
		}
		g.durum = ilerleme{Asama: "indiriliyor", Toplam: y.Boyut}
		go func() {
			if err := g.kur(y, &s.kilit); err != nil {
				fmt.Println("Güncellenemedi:", err)
				g.kilit.Lock()
				g.durum = ilerleme{Asama: "hata", Hata: err.Error()}
				g.kilit.Unlock()
				return
			}
			g.asama("bitti", 0)
		}()
		w.WriteHeader(http.StatusAccepted)
	case istek == "ilerleme" && r.Method == http.MethodGet:
		yanitla(g.ilerlemeOku())
	case istek == "yeniden" && r.Method == http.MethodPost && g.ilerlemeOku().Asama == "bitti":
		s.yeniden.Store(true)
		w.WriteHeader(http.StatusNoContent)
		go s.kapat()
	default:
		w.WriteHeader(http.StatusNotFound)
	}
}
