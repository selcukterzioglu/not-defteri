package main

import (
	"syscall"
	"unsafe"
)

// Windows sürümünün konsol penceresi yoktur; iletiler pencereyle gösterilir.
func bildir(ileti string) {
	metin, _ := syscall.UTF16PtrFromString(ileti)
	baslik, _ := syscall.UTF16PtrFromString("Not Defteri")
	const uyariSimgesi = 0x30
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(metin)), uintptr(unsafe.Pointer(baslik)), uyariSimgesi)
}
