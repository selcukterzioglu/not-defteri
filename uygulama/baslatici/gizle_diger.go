//go:build !windows

package main

// Linux'ta adı nokta ile başlayan klasör zaten gizlidir.
func gizle(string) {}
