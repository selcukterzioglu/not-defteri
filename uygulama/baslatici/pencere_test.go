package main

import (
	"bytes"
	"errors"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

func TestPencereKomutu(t *testing.T) {
	yok := func(string) (string, error) { return "", errors.New("yok") }
	edge := filepath.Join("P86", windowsYollari[0])
	w := sistem{os: "windows", ortam: func(a string) string {
		if a == "ProgramFiles(x86)" {
			return "P86"
		}
		return ""
	}, dosyaMi: func(y string) bool { return y == edge }, ara: yok}
	if k := w.pencereKomutu("u"); !slices.Equal(k, []string{edge, "--app=u", "--window-size=1280,860"}) {
		t.Error("windows:", k)
	}
	l := sistem{os: "linux", ara: func(a string) (string, error) {
		if a == "flatpak" {
			return "/f", nil
		}
		return "", errors.New("yok")
	}, calisir: func(_ string, arg ...string) bool { return arg[1] == "com.brave.Browser" }}
	if k := l.pencereKomutu("u"); !slices.Equal(k[:4], []string{"/f", "run", "com.brave.Browser", "--app=u"}) {
		t.Error("flatpak:", k)
	}
	l.ara = yok
	if k := l.pencereKomutu("u"); k != nil {
		t.Error("tarayıcı yoksa nil:", k)
	}
}

func TestLinuxSimgesi(t *testing.T) {
	for komut, beklenen := range map[string]string{
		"/usr/bin/brave":                "brave-127.0.0.1__-Default",
		"/usr/bin/google-chrome-stable": "chrome-127.0.0.1__-Default",
		"/usr/bin/microsoft-edge":       "msedge-127.0.0.1__-Default",
		"/usr/bin/firefox":              "",
	} {
		if k := pencereKimligi([]string{komut, "--app=u"}); k != beklenen {
			t.Error(komut, k)
		}
	}
	if k := pencereKimligi([]string{"/f", "run", "org.chromium.Chromium", "--app=u"}); k != "chromium-127.0.0.1__-Default" {
		t.Error("flatpak:", k)
	}
	kok := t.TempDir()
	ortam := func(a string) string { return map[string]string{"XDG_DATA_HOME": kok}[a] }
	if err := linuxSimgesiniKur([]string{"/usr/bin/brave", "--app=u"}, ortam); err != nil {
		t.Fatal(err)
	}
	d, err := os.ReadFile(filepath.Join(kok, "applications", "brave-127.0.0.1__-Default.desktop"))
	if err != nil || !strings.Contains(string(d), "StartupWMClass=brave-127.0.0.1__-Default") || !strings.Contains(string(d), filepath.Join(kok, "icons")) {
		t.Error("masaüstü dosyası:", string(d), err)
	}
	if p, _ := os.ReadFile(filepath.Join(kok, "icons", "hicolor", "256x256", "apps", "not-defteri.png")); !bytes.HasPrefix(p, []byte("\x89PNG")) {
		t.Error("simge yazılmadı")
	}
}
