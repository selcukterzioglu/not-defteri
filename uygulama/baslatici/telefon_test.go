package main

import (
	"bufio"
	"net"
	"slices"
	"testing"
)

func TestKomsular(t *testing.T) {
	ag := func(s string) net.Addr {
		ip, n, _ := net.ParseCIDR(s)
		n.IP = ip
		return n
	}
	liste := komsular([]net.Addr{ag("192.168.1.21/24")})
	if len(liste) != 253 || !slices.Contains(liste, "192.168.1.9") || slices.Contains(liste, "192.168.1.21") {
		t.Fatal(len(liste))
	}
	if n := len(komsular([]net.Addr{ag("10.5.7.2/16")})); n != 1021 {
		t.Fatal("geniş ağ sınırlanmadı:", n)
	}
	if n := len(komsular([]net.Addr{ag("8.8.8.8/24"), ag("127.0.0.1/8")})); n != 0 {
		t.Fatal("yerel olmayan ağ tarandı:", n)
	}
}

func TestTelefonaSor(t *testing.T) {
	d, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	go func() {
		b, err := d.Accept()
		if err != nil {
			return
		}
		defer b.Close()
		satir, _ := bufio.NewReader(b).ReadString('\n')
		b.Write([]byte("yanit:" + satir))
	}()
	ip, yanit := telefonaSor([]string{"127.0.0.1"}, d.Addr().(*net.TCPAddr).Port, []byte("selam"))
	if ip != "127.0.0.1" || string(yanit) != "yanit:selam" {
		t.Fatal(ip, string(yanit))
	}
}
