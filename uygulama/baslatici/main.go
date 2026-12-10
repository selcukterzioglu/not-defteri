// Not Defteri USB başlatıcısı: uygulamayı yalnız bu bilgisayara açık bir adreste sunar
// ve verileri programın yanındaki gizli ".veri" klasöründe saklar.
package main

import (
	"crypto/rand"
	"crypto/subtle"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

//go:embed all:web
var gomulu embed.FS

const (
	enBuyuk     = 100 << 20
	yedekSayisi = 14
	// Sabit kapı numarası boşsa kullanılır; doluysa rastgele biri seçilir.
	tercihAdres = "127.0.0.1:47615"
)

var adKurali = regexp.MustCompile(`^[a-z0-9]{1,40}$`)

var turler = map[string]string{
	".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png",
	".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}

type sunucu struct {
	veri    string // veri klasörü
	anahtar string // bu çalışmaya özel gizli anahtar
	adres   string // 127.0.0.1:kapı
	web     fs.FS
	kapat   func()
	guncel  *guncelleyici
	yeniden atomic.Bool // kapanınca güncellenen program başlatılsın

	kilit      sync.Mutex // dosya işlemleri sırayla yapılır
	sonYoklama time.Time
	bagli      int           // açık pencere sayısı
	baglanma   int           // şimdiye kadarki bağlantı sayısı
	veda       time.Duration // son pencere kapanınca beklenen süre
}

// Her pencere kapanana kadar bu isteği açık tutar. Son bağlantı kopunca, yerine yenisi
// gelmezse (sayfa yenileme) program da kapanır.
func (s *sunucu) pencere(w http.ResponseWriter, r *http.Request) {
	s.kilit.Lock()
	s.bagli++
	s.baglanma++
	s.kilit.Unlock()
	w.WriteHeader(http.StatusOK)
	if f, ok := w.(http.Flusher); ok {
		f.Flush()
	}
	<-r.Context().Done()
	s.kilit.Lock()
	defer s.kilit.Unlock()
	s.bagli--
	s.sonYoklama = time.Now()
	if s.bagli > 0 {
		return
	}
	sayi := s.baglanma
	time.AfterFunc(s.veda, func() {
		s.kilit.Lock()
		bos := s.baglanma == sayi
		s.kilit.Unlock()
		if bos {
			s.kapat()
		}
	})
}

func (s *sunucu) yokla() {
	s.kilit.Lock()
	defer s.kilit.Unlock()
	s.sonYoklama = time.Now()
}

func (s *sunucu) bosSure() time.Duration {
	s.kilit.Lock()
	defer s.kilit.Unlock()
	if s.bagli > 0 {
		return 0
	}
	return time.Since(s.sonYoklama)
}

func (s *sunucu) dosya(ad string) string { return filepath.Join(s.veri, ad+".json") }

// Önce geçici dosyaya yazılıp sonra adı değiştirilir: yarım kalan yazma eski veriyi bozmaz.
func guvenliYaz(hedef string, icerik []byte) error {
	gecici, err := os.CreateTemp(filepath.Dir(hedef), ".yaziliyor-*")
	if err != nil {
		return err
	}
	defer os.Remove(gecici.Name())
	_, err = gecici.Write(icerik)
	if err == nil {
		err = gecici.Sync()
	}
	if kapanis := gecici.Close(); err == nil {
		err = kapanis
	}
	if err != nil {
		return err
	}
	return os.Rename(gecici.Name(), hedef)
}

// Günün ilk değişikliğinden önceki hâl saklanır; her dosyanın son birkaç günü tutulur.
func (s *sunucu) yedekle(ad string) error {
	eski, err := os.ReadFile(s.dosya(ad))
	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	// Yarım kalmış dosya yedeklenmez: sağlam yedeklerin yerini almasın
	if !json.Valid(eski) {
		return nil
	}
	klasor := filepath.Join(s.veri, "yedekler")
	if err := os.MkdirAll(klasor, 0o700); err != nil {
		return err
	}
	hedef := filepath.Join(klasor, ad+"_"+time.Now().Format("2006-01-02")+".json")
	if _, err := os.Stat(hedef); err == nil {
		return nil
	}
	if err := guvenliYaz(hedef, eski); err != nil {
		return err
	}
	liste := s.yedekler(ad)
	for len(liste) > yedekSayisi {
		os.Remove(liste[0])
		liste = liste[1:]
	}
	return nil
}

func (s *sunucu) yedekler(ad string) []string {
	liste, _ := filepath.Glob(filepath.Join(s.veri, "yedekler", ad+"_*.json"))
	sort.Strings(liste)
	return liste
}

// En yeni okunabilen günlük yedek; yoksa boş.
func (s *sunucu) sonSaglamYedek(ad string) (yol string, zaman time.Time) {
	liste := s.yedekler(ad)
	for i := len(liste) - 1; i >= 0; i-- {
		icerik, err := os.ReadFile(liste[i])
		bilgi, hata := os.Stat(liste[i])
		if err == nil && hata == nil && json.Valid(icerik) {
			return liste[i], bilgi.ModTime()
		}
	}
	return "", time.Time{}
}

// Kilit tutulurken çağrılır. Gövde: {"bozuk":true,"yedek":"<yedeğin zamanı ya da boş>"}
func (s *sunucu) bozukBildir(w http.ResponseWriter, ad string) {
	yanit := map[string]any{"bozuk": true, "yedek": ""}
	if yol, zaman := s.sonSaglamYedek(ad); yol != "" {
		yanit["yedek"] = zaman.Format(time.RFC3339)
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(http.StatusConflict)
	json.NewEncoder(w).Encode(yanit)
}

func saltOkunur(err error) bool {
	var hata *fs.PathError
	return errors.As(err, &hata) && (strings.Contains(strings.ToLower(hata.Err.Error()), "read-only") || strings.Contains(strings.ToLower(hata.Err.Error()), "write protected"))
}

// Okunamayan dosyanın yerine son sağlam yedek konur. Bozuk dosya "bozuk" klasörüne taşınır
// (taşınamazsa silinir); sağlam dosyanın üzerine yazılmaz.
func (s *sunucu) yedektenAc(w http.ResponseWriter, ad string) {
	if !adKurali.MatchString(ad) {
		http.Error(w, "geçersiz ad", http.StatusBadRequest)
		return
	}
	s.kilit.Lock()
	defer s.kilit.Unlock()
	hedef := s.dosya(ad)
	if icerik, err := os.ReadFile(hedef); err == nil && json.Valid(icerik) {
		http.Error(w, "Dosya sağlam; yedekten açmaya gerek yok.", http.StatusBadRequest)
		return
	}
	yol, _ := s.sonSaglamYedek(ad)
	if yol == "" {
		http.Error(w, "Okunabilen bir yedek bulunamadı.", http.StatusNotFound)
		return
	}
	yedek, err := os.ReadFile(yol)
	if err == nil {
		klasor := filepath.Join(s.veri, "bozuk")
		if os.MkdirAll(klasor, 0o700) != nil ||
			os.Rename(hedef, filepath.Join(klasor, ad+"_"+time.Now().Format("2006-01-02_150405")+".json")) != nil {
			if hata := os.Remove(hedef); hata != nil && !errors.Is(hata, fs.ErrNotExist) {
				err = hata
			}
		}
	}
	if err == nil {
		err = guvenliYaz(hedef, yedek)
	}
	if err != nil {
		fmt.Println("Yedekten açılamadı:", err)
		metin := err.Error()
		if saltOkunur(err) {
			metin = "Bellek yalnız okunur durumda, önce onarılmalı (Windows'ta sürücü özelliklerinden hata denetimi, Linux'ta fsck)."
		}
		http.Error(w, metin, http.StatusInternalServerError)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *sunucu) dosyaIstegi(w http.ResponseWriter, r *http.Request, ad string) {
	if !adKurali.MatchString(ad) {
		http.Error(w, "geçersiz ad", http.StatusBadRequest)
		return
	}
	switch r.Method {
	case http.MethodGet:
		s.kilit.Lock()
		defer s.kilit.Unlock()
		icerik, err := os.ReadFile(s.dosya(ad))
		if errors.Is(err, fs.ErrNotExist) {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		if err != nil || !json.Valid(icerik) {
			// Bellek düzgün çıkarılmadığında dosya okunamaz ya da yarım kalır; sayfa yedekten açmayı önerir
			fmt.Println("Okunamadı:", ad, err)
			s.bozukBildir(w, ad)
			return
		}
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.Write(icerik)
	case http.MethodPut:
		icerik, err := io.ReadAll(http.MaxBytesReader(w, r.Body, enBuyuk))
		if err != nil || !json.Valid(icerik) {
			http.Error(w, "geçersiz içerik", http.StatusBadRequest)
			return
		}
		s.kilit.Lock()
		defer s.kilit.Unlock()
		err = os.MkdirAll(s.veri, 0o700)
		if err == nil {
			err = s.yedekle(ad)
		}
		if err == nil {
			err = guvenliYaz(s.dosya(ad), icerik)
		}
		if err != nil {
			fmt.Println("Yazılamadı:", err)
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	case http.MethodDelete:
		s.kilit.Lock()
		defer s.kilit.Unlock()
		// Silinen kullanıcının eski kopyaları da kalmamalı
		for _, yol := range append(s.yedekler(ad), s.dosya(ad)) {
			if err := os.Remove(yol); err != nil && !errors.Is(err, fs.ErrNotExist) {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
		}
		w.WriteHeader(http.StatusNoContent)
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
	}
}

func (s *sunucu) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	// Başka bir alan adı üzerinden bu adrese yönlendirme (DNS rebinding) kabul edilmez
	if r.Host != s.adres {
		w.WriteHeader(http.StatusForbidden)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Referrer-Policy", "no-referrer")
	if istek, api := strings.CutPrefix(r.URL.Path, "/api/"); api {
		if subtle.ConstantTimeCompare([]byte(r.Header.Get("X-Anahtar")), []byte(s.anahtar)) != 1 {
			w.WriteHeader(http.StatusForbidden)
			return
		}
		s.yokla()
		switch {
		case istek == "pencere":
			s.pencere(w, r)
		case istek == "yasiyor":
			w.WriteHeader(http.StatusNoContent)
		case istek == "kapat" && r.Method == http.MethodPost:
			w.WriteHeader(http.StatusNoContent)
			go s.kapat()
		case istek == "guncelleme" || strings.HasPrefix(istek, "guncelleme/"):
			s.guncellemeIstegi(w, r, strings.TrimPrefix(strings.TrimPrefix(istek, "guncelleme"), "/"))
		case istek == "telefon" && r.Method == http.MethodPost:
			s.telefonIstegi(w, r)
		case strings.HasPrefix(istek, "yedekten/") && r.Method == http.MethodPost:
			s.yedektenAc(w, strings.TrimPrefix(istek, "yedekten/"))
		case strings.HasPrefix(istek, "dosya/"):
			s.dosyaIstegi(w, r, strings.TrimPrefix(istek, "dosya/"))
		default:
			w.WriteHeader(http.StatusNotFound)
		}
		return
	}
	ad := strings.TrimPrefix(path.Clean(r.URL.Path), "/")
	if ad == "" {
		ad = "index.html"
	}
	icerik, err := fs.ReadFile(s.web, ad)
	if err != nil {
		w.WriteHeader(http.StatusNotFound)
		return
	}
	// Tür, Windows kayıt defterine bırakılmaz
	if tur := turler[path.Ext(ad)]; tur != "" {
		w.Header().Set("Content-Type", tur)
	}
	if ad == "index.html" {
		icerik = []byte(strings.Replace(string(icerik), "<head>", `<head><meta name="nd-baslatici" content="1">`, 1))
	}
	w.Write(icerik)
}

type calisan struct{ Adres, Anahtar string }

func yasiyorMu(c calisan) bool {
	istek, err := http.NewRequest(http.MethodGet, "http://"+c.Adres+"/api/yasiyor", nil)
	if err != nil || !strings.HasPrefix(c.Adres, "127.0.0.1:") {
		return false
	}
	istek.Header.Set("X-Anahtar", c.Anahtar)
	yanit, err := (&http.Client{Timeout: time.Second}).Do(istek)
	if err != nil {
		return false
	}
	yanit.Body.Close()
	return yanit.StatusCode == http.StatusNoContent
}

// Verilerin duracağı klasör: programın klasörü. "app" içindeki program doğrudan çalıştırılsa da
// veriler ana klasörde kalır.
func anaKlasor(program string) string {
	klasor := filepath.Dir(program)
	if filepath.Base(klasor) == "app" {
		return filepath.Dir(klasor)
	}
	return klasor
}

// Veri klasörü gizlidir. Eski sürümlerin görünen "veri" klasörü ilk açılışta gizli ada taşınır.
func veriKlasoru(ust string) (string, error) {
	veri, eski := filepath.Join(ust, ".veri"), filepath.Join(ust, "veri")
	if _, err := os.Stat(veri); errors.Is(err, fs.ErrNotExist) {
		if bilgi, err := os.Stat(eski); err == nil && bilgi.IsDir() {
			var c calisan
			if icerik, err := os.ReadFile(filepath.Join(eski, ".calisiyor")); err == nil && json.Unmarshal(icerik, &c) == nil && yasiyorMu(c) {
				return "", errors.New("eski sürüm hâlâ açık; kapatıp yeniden deneyin")
			}
			if err := os.Rename(eski, veri); err != nil {
				return "", fmt.Errorf("eski veri klasörü taşınamadı: %w", err)
			}
		}
	}
	if err := os.MkdirAll(veri, 0o700); err != nil {
		return "", fmt.Errorf("veri klasörü oluşturulamadı (bellek yazmaya kapalı olabilir): %w", err)
	}
	gizle(veri)
	return veri, nil
}

func calistir() error {
	klasor := flag.String("klasor", "", "verilerin yazılacağı klasörün üstü (varsayılan: programın klasörü)")
	tarayicisiz := flag.Bool("tarayicisiz", false, "tarayıcıyı açma")
	bekleme := flag.Duration("bekleme", 15*time.Minute, "hiç pencere bağlanmazsa kapanma süresi")
	flag.Parse()
	program, err := os.Executable()
	if err != nil {
		return err
	}
	programKlasoru := anaKlasor(program)
	if *klasor == "" {
		*klasor = programKlasoru
	}
	veri, err := veriKlasoru(*klasor)
	if err != nil {
		return err
	}

	// Aynı klasör için ikinci kez çalıştırılırsa açık olana gidilir: iki program aynı dosyaya yazmasın
	isaret := filepath.Join(veri, ".calisiyor")
	if icerik, err := os.ReadFile(isaret); err == nil {
		var c calisan
		if json.Unmarshal(icerik, &c) == nil && yasiyorMu(c) {
			adres := "http://" + c.Adres + "/?k=" + c.Anahtar
			fmt.Println("Not Defteri zaten açık:", adres)
			if !*tarayicisiz {
				uygulamayiAc(adres)
			}
			return nil
		}
	}

	dinleyici, err := net.Listen("tcp", tercihAdres)
	if err != nil {
		dinleyici, err = net.Listen("tcp", "127.0.0.1:0")
	}
	if err != nil {
		return err
	}
	rastgele := make([]byte, 24)
	if _, err := rand.Read(rastgele); err != nil {
		return err
	}
	web, err := fs.Sub(gomulu, "web")
	if err != nil {
		return err
	}
	s := &sunucu{veri: veri, anahtar: hex.EncodeToString(rastgele), adres: dinleyici.Addr().String(), web: web, sonYoklama: time.Now(), veda: 5 * time.Second, guncel: yeniGuncelleyici(programKlasoru)}
	http1 := &http.Server{Handler: s, ReadHeaderTimeout: 10 * time.Second}
	var birKez sync.Once
	s.kapat = func() {
		birKez.Do(func() {
			time.Sleep(300 * time.Millisecond)
			s.kilit.Lock() // süren yazma bitsin
			defer s.kilit.Unlock()
			os.Remove(isaret)
			http1.Close()
		})
	}
	icerik, _ := json.Marshal(calisan{s.adres, s.anahtar})
	if err := guvenliYaz(isaret, icerik); err != nil {
		return fmt.Errorf("veri klasörüne yazılamıyor: %w", err)
	}
	s.guncel.temizle()
	go func() {
		for range time.Tick(15 * time.Second) {
			if s.bosSure() > *bekleme {
				s.kapat()
			}
		}
	}()

	adres := "http://" + s.adres + "/?k=" + s.anahtar
	fmt.Println("NOT DEFTERİ çalışıyor.")
	fmt.Println("Veriler:", veri)
	fmt.Println("Tarayıcı açılmazsa şu adresi açın:", adres)
	fmt.Println("Uygulama penceresini kapattığınızda program da kapanır.")
	if !*tarayicisiz {
		uygulamayiAc(adres)
	}
	if err := http1.Serve(dinleyici); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	if s.yeniden.Load() {
		return yenidenBaslat(programKlasoru)
	}
	return nil
}

// Güncellemeden sonra yeni program aynı seçeneklerle açılır. Eski pencerenin kapanması beklenir.
func yenidenBaslat(klasor string) error {
	ad := linuxDosyasi
	if runtime.GOOS == "windows" {
		ad = windowsDosyasi
	}
	time.Sleep(time.Second)
	komut := exec.Command(filepath.Join(klasor, ad), os.Args[1:]...)
	komut.Stdout, komut.Stderr = os.Stdout, os.Stderr
	if err := komut.Start(); err != nil {
		return fmt.Errorf("güncellendi ama yeniden başlatılamadı, programı elle açın: %w", err)
	}
	return nil
}

func main() {
	if err := calistir(); err != nil {
		bildir("Not Defteri açılamadı: " + err.Error())
		os.Exit(1)
	}
}
