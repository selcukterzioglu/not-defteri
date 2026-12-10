package main

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"
	"time"
)

func yeni(t *testing.T) *sunucu {
	return &sunucu{veri: filepath.Join(t.TempDir(), "veri"), anahtar: "gizli", adres: "127.0.0.1:1",
		web: fstest.MapFS{"index.html": {Data: []byte("<html><head></head></html>")}}, kapat: func() {},
		veda: 50 * time.Millisecond}
}

func iste(s *sunucu, yontem, yol, govde, anahtar, host string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(yontem, yol, strings.NewReader(govde))
	r.Host = host
	r.Header.Set("X-Anahtar", anahtar)
	w := httptest.NewRecorder()
	s.ServeHTTP(w, r)
	return w
}

func TestDosyaIslemleri(t *testing.T) {
	s := yeni(t)
	api := func(yontem, ad, govde string) *httptest.ResponseRecorder {
		return iste(s, yontem, "/api/dosya/"+ad, govde, "gizli", s.adres)
	}
	if k := api("GET", "abc", "").Code; k != http.StatusNoContent {
		t.Fatal("olmayan dosya:", k)
	}
	for _, govde := range []string{`{"a":1}`, `{"a":2}`, `{"a":3}`} {
		if k := api("PUT", "abc", govde).Code; k != http.StatusNoContent {
			t.Fatal("yazma:", k)
		}
	}
	if g := api("GET", "abc", "").Body.String(); g != `{"a":3}` {
		t.Fatal("okuma:", g)
	}
	yedek := s.yedekler("abc")
	if len(yedek) != 1 {
		t.Fatal("günde bir yedek olmalı:", yedek)
	}
	if g, _ := os.ReadFile(yedek[0]); string(g) != `{"a":1}` {
		t.Fatal("yedek günün ilk hâli olmalı:", string(g))
	}
	if k := api("PUT", "abc", "yarım {").Code; k != http.StatusBadRequest || api("GET", "abc", "").Body.String() != `{"a":3}` {
		t.Fatal("bozuk içerik veriyi değiştirmemeli:", k)
	}
	if k := api("DELETE", "abc", "").Code; k != http.StatusNoContent || len(s.yedekler("abc")) != 0 {
		t.Fatal("silme yedekleri de silmeli:", k)
	}
}

func TestErisim(t *testing.T) {
	s := yeni(t)
	durum := []struct {
		ad, yol, anahtar, host string
		kod                    int
	}{
		{"anahtarsız", "/api/dosya/abc", "", s.adres, 403},
		{"yanlış anahtar", "/api/dosya/abc", "x", s.adres, 403},
		{"başka alan adı", "/api/dosya/abc", "gizli", "kotu.example:1", 403},
		{"klasör dışı", "/api/dosya/..%2F..%2Fx", "gizli", s.adres, 400},
		{"gizli dosya", "/api/dosya/.calisiyor", "gizli", s.adres, 400},
	}
	for _, d := range durum {
		if k := iste(s, "GET", d.yol, "", d.anahtar, d.host).Code; k != d.kod {
			t.Error(d.ad, k)
		}
	}
	if g := iste(s, "GET", "/", "", "", s.adres).Body.String(); !strings.Contains(g, "nd-baslatici") || strings.Contains(g, "gizli") {
		t.Error("sayfa:", g)
	}
}

func TestPencereKapaninca(t *testing.T) {
	s := yeni(t)
	kapandi := make(chan bool, 8)
	s.kapat = func() { kapandi <- true }
	ag := httptest.NewServer(s)
	defer ag.Close()
	s.adres = ag.Listener.Addr().String()
	ac := func() (kapa func()) {
		ctx, iptal := context.WithCancel(context.Background())
		r, _ := http.NewRequestWithContext(ctx, "GET", ag.URL+"/api/pencere", nil)
		r.Header.Set("X-Anahtar", s.anahtar)
		yanit, err := http.DefaultClient.Do(r)
		if err != nil || yanit.StatusCode != 200 {
			t.Fatal("bağlanamadı:", err)
		}
		return func() { iptal(); yanit.Body.Close() }
	}
	bekle := func() bool {
		select {
		case <-kapandi:
			return true
		case <-time.After(300 * time.Millisecond):
			return false
		}
	}
	a, b := ac(), ac()
	b()
	if bekle() {
		t.Fatal("başka pencere açıkken kapanmamalı")
	}
	if s.bosSure() != 0 {
		t.Fatal("açık pencere varken boş sayılmamalı")
	}
	a()
	c := ac() // yenilenen sayfa
	if bekle() {
		t.Fatal("yenilemede kapanmamalı")
	}
	c()
	if !bekle() {
		t.Fatal("son pencere kapanınca kapanmalı")
	}
}

func TestVeriKlasoruGizlenirVeEskisiTasinir(t *testing.T) {
	ust := t.TempDir()
	eski := filepath.Join(ust, "veri")
	if err := os.MkdirAll(filepath.Join(eski, "yedekler"), 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(eski, "profiller.json"), []byte("[1]"), 0o600); err != nil {
		t.Fatal(err)
	}
	veri, err := veriKlasoru(ust)
	if err != nil || veri != filepath.Join(ust, ".veri") {
		t.Fatal(veri, err)
	}
	if icerik, err := os.ReadFile(filepath.Join(veri, "profiller.json")); err != nil || string(icerik) != "[1]" {
		t.Fatal("eski veri taşınmalı:", string(icerik), err)
	}
	if _, err := os.Stat(eski); !os.IsNotExist(err) {
		t.Fatal("görünen klasör kalmamalı")
	}
	// Gizli klasör varken sonradan konan "veri" klasörüne dokunulmaz
	if err := os.Mkdir(eski, 0o700); err != nil {
		t.Fatal(err)
	}
	if _, err := veriKlasoru(ust); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(eski); err != nil {
		t.Fatal(err)
	}
}

func TestAnaKlasor(t *testing.T) {
	ust := filepath.Join("usb", "Not Defteri")
	for _, program := range []string{filepath.Join(ust, "Not Defteri.exe"), filepath.Join(ust, "app", "not-defteri-linux")} {
		if k := anaKlasor(program); k != ust {
			t.Fatal(program, "->", k)
		}
	}
}

func TestYedektenAc(t *testing.T) {
	s := yeni(t)
	api := func(yontem, yol, govde string) *httptest.ResponseRecorder {
		return iste(s, yontem, "/api/"+yol, govde, "gizli", s.adres)
	}
	api("PUT", "dosya/abc", `{"a":1}`)
	api("PUT", "dosya/abc", `{"a":2}`)
	if k := api("POST", "yedekten/abc", "").Code; k != http.StatusBadRequest {
		t.Fatal("sağlam dosya yedekten açılmamalı:", k)
	}
	// fsck sonrası gibi boş kalmış dosya
	os.WriteFile(s.dosya("abc"), nil, 0o600)
	w := api("GET", "dosya/abc", "")
	if w.Code != http.StatusConflict || !strings.Contains(w.Body.String(), `"bozuk":true`) || strings.Contains(w.Body.String(), `"yedek":""`) {
		t.Fatal("bozuk dosya bildirilmeli:", w.Code, w.Body.String())
	}
	if k := api("PUT", "dosya/abc", `{"a":3}`).Code; k != http.StatusNoContent {
		t.Fatal("bozuk dosyanın üzerine yazılabilmeli:", k)
	}
	if g, _ := os.ReadFile(s.yedekler("abc")[0]); string(g) != `{"a":1}` {
		t.Fatal("bozuk içerik yedeğe geçmemeli:", string(g))
	}
	os.WriteFile(s.dosya("abc"), []byte(`{"a":`), 0o600)
	if k := api("POST", "yedekten/abc", "").Code; k != http.StatusNoContent {
		t.Fatal("yedekten açma:", k)
	}
	if g := api("GET", "dosya/abc", "").Body.String(); g != `{"a":1}` {
		t.Fatal("yedek geri gelmeli:", g)
	}
	if bozuk, _ := filepath.Glob(filepath.Join(s.veri, "bozuk", "abc_*.json")); len(bozuk) != 1 {
		t.Fatal("bozuk dosya saklanmalı:", bozuk)
	}
	os.WriteFile(s.dosya("yok"), []byte("x"), 0o600)
	if w := api("GET", "dosya/yok", ""); w.Code != http.StatusConflict || !strings.Contains(w.Body.String(), `"yedek":""`) {
		t.Fatal("yedeksiz bozuk dosya:", w.Code, w.Body.String())
	}
	if k := api("POST", "yedekten/yok", "").Code; k != http.StatusNotFound {
		t.Fatal("yedek yoksa açılmamalı:", k)
	}
}
