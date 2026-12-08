// Telefonla eşitleme. QR'ı okutan telefon bu kapıda bekler; bağlantıyı bilgisayar açar, böylece
// güvenlik duvarında izin gerekmez. Taşınan satırlar sayfada şifrelenir, program içlerini bilmez.
package main

import (
	"bufio"
	"bytes"
	"io"
	"net"
	"net/http"
	"strconv"
	"sync"
	"time"
)

const telefonKapisi = 47800

// Ağın tamamı değil, bilgisayarın adresinin çevresi taranır (en çok /22: 1022 adres)
const enGenisMaske = 22

func komsular(adresler []net.Addr) []string {
	var liste []string
	for _, a := range adresler {
		ag, tamam := a.(*net.IPNet)
		if !tamam {
			continue
		}
		ip := ag.IP.To4()
		if ip == nil || !ip.IsPrivate() {
			continue
		}
		uzunluk, _ := ag.Mask.Size()
		maske := net.CIDRMask(max(uzunluk, enGenisMaske), 32)
		taban := ip.Mask(maske)
		bas := uint32(taban[0])<<24 | uint32(taban[1])<<16 | uint32(taban[2])<<8 | uint32(taban[3])
		boyut := ^(uint32(maske[0])<<24 | uint32(maske[1])<<16 | uint32(maske[2])<<8 | uint32(maske[3]))
		for i := uint32(1); i < boyut; i++ {
			n := bas + i
			aday := net.IPv4(byte(n>>24), byte(n>>16), byte(n>>8), byte(n))
			if !aday.Equal(ip) {
				liste = append(liste, aday.String())
			}
		}
	}
	return liste
}

func agAdresleri() []net.Addr {
	var liste []net.Addr
	arayuzler, _ := net.Interfaces()
	for _, a := range arayuzler {
		if a.Flags&net.FlagUp == 0 || a.Flags&net.FlagRunning == 0 || a.Flags&net.FlagLoopback != 0 {
			continue
		}
		adresler, _ := a.Addrs()
		liste = append(liste, adresler...)
	}
	return liste
}

// telefonaSor satırı kapısı açık adaylara sırayla gönderir; ilk dolu yanıtı ve adresini döner.
func telefonaSor(adaylar []string, kapi int, satir []byte) (string, []byte) {
	type acik struct {
		ip  string
		bag net.Conn
	}
	bulunan := make(chan acik, len(adaylar))
	sira := make(chan struct{}, 256)
	var bekle sync.WaitGroup
	for _, ip := range adaylar {
		bekle.Add(1)
		sira <- struct{}{}
		go func() {
			defer func() { <-sira; bekle.Done() }()
			if bag, err := net.DialTimeout("tcp", net.JoinHostPort(ip, strconv.Itoa(kapi)), 700*time.Millisecond); err == nil {
				bulunan <- acik{ip, bag}
			}
		}()
	}
	go func() { bekle.Wait(); close(bulunan) }()

	var ip string
	var yanit []byte
	for a := range bulunan {
		if ip == "" {
			a.bag.SetDeadline(time.Now().Add(time.Minute))
			if _, err := a.bag.Write(append(satir, '\n')); err == nil {
				okunan, err := bufio.NewReader(io.LimitReader(a.bag, enBuyuk)).ReadBytes('\n')
				if err == nil && len(okunan) > 1 {
					ip, yanit = a.ip, okunan[:len(okunan)-1]
				}
			}
		}
		a.bag.Close()
	}
	return ip, yanit
}

func (s *sunucu) telefonIstegi(w http.ResponseWriter, r *http.Request) {
	satir, err := io.ReadAll(http.MaxBytesReader(w, r.Body, enBuyuk))
	if err != nil || len(satir) == 0 || bytes.ContainsRune(satir, '\n') {
		http.Error(w, "geçersiz içerik", http.StatusBadRequest)
		return
	}
	var adaylar []string
	if ip := r.URL.Query().Get("ip"); ip == "" {
		adaylar = komsular(agAdresleri())
	} else if adres := net.ParseIP(ip); adres != nil && adres.IsPrivate() {
		adaylar = []string{ip}
	} else {
		http.Error(w, "geçersiz adres", http.StatusBadRequest)
		return
	}
	ip, yanit := telefonaSor(adaylar, telefonKapisi, satir)
	if ip == "" {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	w.Header().Set("X-Telefon", ip)
	w.Write(yanit)
}
