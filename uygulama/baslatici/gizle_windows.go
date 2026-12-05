package main

import "syscall"

// Windows'ta nokta ile başlayan ad gizlemeye yetmez; klasöre "gizli" niteliği verilir.
func gizle(yol string) {
	ad, err := syscall.UTF16PtrFromString(yol)
	if err != nil {
		return
	}
	if nitelik, err := syscall.GetFileAttributes(ad); err == nil {
		// Niteliği desteklemeyen bellekte klasör görünür kalır; program yine çalışır
		_ = syscall.SetFileAttributes(ad, nitelik|syscall.FILE_ATTRIBUTE_HIDDEN)
	}
}
