package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
)

// Adres çubuğu ve sekme olmadan, ayrı pencere açabilen tarayıcılar.
var (
	windowsYollari = []string{
		`Microsoft\Edge\Application\msedge.exe`,
		`Google\Chrome\Application\chrome.exe`,
		`BraveSoftware\Brave-Browser\Application\brave.exe`,
		`Chromium\Application\chrome.exe`,
	}
	linuxAdlari   = []string{"google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "brave", "brave-browser", "microsoft-edge", "microsoft-edge-stable"}
	flatpakAdlari = []string{"com.google.Chrome", "org.chromium.Chromium", "com.brave.Browser", "com.microsoft.Edge"}
)

type sistem struct {
	os      string
	ortam   func(string) string
	dosyaMi func(string) bool
	ara     func(string) (string, error)
	calisir func(string, ...string) bool
}

var buSistem = sistem{
	os:      runtime.GOOS,
	ortam:   os.Getenv,
	dosyaMi: func(y string) bool { b, err := os.Stat(y); return err == nil && !b.IsDir() },
	ara:     exec.LookPath,
	calisir: func(ad string, arg ...string) bool { return exec.Command(ad, arg...).Run() == nil },
}

// Uygulama penceresini açacak komut; uygun tarayıcı yoksa nil.
func (s sistem) pencereKomutu(adres string) []string {
	arg := []string{"--app=" + adres, "--window-size=1280,860"}
	if s.os == "windows" {
		for _, yol := range windowsYollari {
			for _, kok := range []string{"ProgramFiles(x86)", "ProgramFiles", "LocalAppData"} {
				if k := s.ortam(kok); k != "" {
					if tam := filepath.Join(k, yol); s.dosyaMi(tam) {
						return append([]string{tam}, arg...)
					}
				}
			}
		}
		return nil
	}
	for _, ad := range linuxAdlari {
		if tam, err := s.ara(ad); err == nil {
			return append([]string{tam}, arg...)
		}
	}
	if flatpak, err := s.ara("flatpak"); err == nil {
		for _, ad := range flatpakAdlari {
			if s.calisir(flatpak, "info", ad) {
				return append([]string{flatpak, "run", ad}, arg...)
			}
		}
	}
	return nil
}

func baslatKomut(parcalar []string) error {
	komut := exec.Command(parcalar[0], parcalar[1:]...)
	if err := komut.Start(); err != nil {
		return err
	}
	go komut.Wait()
	return nil
}

// Önce kendi penceresinde; olmazsa varsayılan tarayıcının sekmesinde açılır.
func uygulamayiAc(adres string) {
	if p := buSistem.pencereKomutu(adres); p != nil {
		if runtime.GOOS == "linux" {
			// Görev çubuğunda tarayıcının değil Not Defteri'nin simgesi görünsün
			_ = linuxSimgesiniKur(p, os.Getenv)
		}
		if baslatKomut(p) == nil {
			return
		}
	}
	var sekme []string
	switch runtime.GOOS {
	case "windows":
		sekme = []string{"rundll32", "url.dll,FileProtocolHandler", adres}
	case "darwin":
		sekme = []string{"open", adres}
	default:
		sekme = []string{"xdg-open", adres}
	}
	if err := baslatKomut(sekme); err != nil {
		bildir(fmt.Sprintf("Tarayıcı açılamadı: %v\nŞu adresi tarayıcıda açın:\n%s", err, adres))
	}
}
