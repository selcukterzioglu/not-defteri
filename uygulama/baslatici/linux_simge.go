package main

// Linux'ta (GNOME, KDE) tarayıcının uygulama penceresi görev çubuğunda tarayıcının simgesiyle görünür.
// Pencere kimliği (Wayland app_id) adresten türetilir: ör. "brave-127.0.0.1__-Default"; tarayıcı
// --class seçeneğine bakmaz. Bu kimlikle eşleşen gizli bir .desktop dosyası ve simge kullanıcının
// klasörüne yazılırsa masaüstü pencereyi Not Defteri simgesiyle gösterir.

import (
	"bytes"
	_ "embed"
	"os"
	"path/filepath"
	"strings"
)

//go:embed simge/simge-256.png
var simgePNG []byte

// Komuttaki tarayıcının pencere kimliği önekleri (Chromium'un program sınıfı adı).
var tarayiciOnekleri = []struct{ parca, onek string }{
	{"brave", "brave"},
	{"microsoft-edge", "msedge"},
	{"com.microsoft.Edge", "msedge"},
	{"google-chrome", "chrome"},
	{"com.google.Chrome", "chrome"},
	{"chromium", "chromium"},
	{"org.chromium.Chromium", "chromium"},
}

// Uygulama penceresinin kimliği; tarayıcı tanınmazsa boş.
func pencereKimligi(komut []string) string {
	for _, p := range komut {
		if strings.HasPrefix(p, "--") {
			break
		}
		ad := filepath.Base(p)
		for _, t := range tarayiciOnekleri {
			if strings.Contains(ad, t.parca) {
				// Adresin yalnız sunucu kısmı kullanılır; kapı numarası kimliğe girmez
				return t.onek + "-127.0.0.1__-Default"
			}
		}
	}
	return ""
}

func masaustuDosyasi(kimlik, simgeYolu string) string {
	return "[Desktop Entry]\nType=Application\nName=Not Defteri\nComment=Öğretmen not defteri\n" +
		"Icon=" + simgeYolu + "\nExec=true\nNoDisplay=true\nStartupWMClass=" + kimlik + "\n"
}

// Değişmemişse yazmaz.
func ayniDegilseYaz(yol string, icerik []byte) error {
	if eski, err := os.ReadFile(yol); err == nil && bytes.Equal(eski, icerik) {
		return nil
	}
	if err := os.MkdirAll(filepath.Dir(yol), 0o755); err != nil {
		return err
	}
	return os.WriteFile(yol, icerik, 0o644)
}

// Pencere açılmadan önce çağrılır; hata pencerenin açılmasını engellemez.
func linuxSimgesiniKur(komut []string, ortam func(string) string) error {
	kimlik := pencereKimligi(komut)
	if kimlik == "" {
		return nil
	}
	veri := ortam("XDG_DATA_HOME")
	if veri == "" {
		ev := ortam("HOME")
		if ev == "" {
			return nil
		}
		veri = filepath.Join(ev, ".local", "share")
	}
	simgeYolu := filepath.Join(veri, "icons", "hicolor", "256x256", "apps", "not-defteri.png")
	if err := ayniDegilseYaz(simgeYolu, simgePNG); err != nil {
		return err
	}
	return ayniDegilseYaz(filepath.Join(veri, "applications", kimlik+".desktop"), []byte(masaustuDosyasi(kimlik, simgeYolu)))
}
