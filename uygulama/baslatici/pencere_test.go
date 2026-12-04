package main

import (
	"errors"
	"path/filepath"
	"slices"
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
