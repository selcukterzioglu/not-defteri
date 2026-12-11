#!/usr/bin/env python3
"""Masaüstü simgesini üretir: simge.svg -> simge.ico, simge-256.png ve ../rsrc_windows_amd64.syso.

Go, Windows için derlerken klasördeki .syso dosyasını kendiliğinden bağlar; böylece
"Not Defteri.exe" bu simgeyle görünür. Gerekenler: python3 ve rsvg-convert.
Çalıştırma: python3 uret.py (simge.svg değişince yeniden çalıştırılır).
"""
import os
import struct
import subprocess

BURASI = os.path.dirname(os.path.abspath(__file__))
BOYUTLAR = [16, 24, 32, 48, 64, 128, 256]


def pngler():
    svg = os.path.join(BURASI, 'simge.svg')
    return [subprocess.run(['rsvg-convert', '-w', str(n), '-h', str(n), svg], capture_output=True, check=True).stdout for n in BOYUTLAR]


def ico(resimler):
    """PNG girdili .ico (Windows Vista ve sonrası)."""
    bas = struct.pack('<HHH', 0, 1, len(resimler))
    yer = 6 + 16 * len(resimler)
    girdiler = b''
    for n, p in zip(BOYUTLAR, resimler):
        girdiler += struct.pack('<BBBBHHII', n % 256, n % 256, 0, 0, 1, 32, len(p), yer)
        yer += len(p)
    return bas + girdiler + b''.join(resimler)


def hizala(b, n=8):
    return b + b'\0' * (-len(b) % n)


def syso(resimler):
    """Tek .rsrc bölümlü COFF nesnesi: RT_ICON (her boyut ayrı) ve RT_GROUP_ICON (kimlik 1)."""
    RT_ICON, RT_GROUP_ICON, DIL = 3, 14, 0x0409
    grup = struct.pack('<HHH', 0, 1, len(resimler)) + b''.join(
        struct.pack('<BBBBHHIH', n % 256, n % 256, 0, 0, 1, 32, len(p), i + 1) for i, (n, p) in enumerate(zip(BOYUTLAR, resimler)))
    # Yaprak sırası: simgeler, sonra grup
    veriler = list(resimler) + [grup]

    def dizin(adet):
        return struct.pack('<IIHHHH', 0, 0, 0, 0, 0, adet)

    # Yerleşim: kök, tür dizinleri, ad dizinleri ve dil dizinleri, veri girdileri, veriler
    kok = 16 + 8 * 2
    tur_ikon = kok
    tur_grup = tur_ikon + 16 + 8 * len(resimler)
    dil_bas = tur_grup + 16 + 8
    dil_boyu = 16 + 8
    girdi_bas = dil_bas + dil_boyu * len(veriler)
    veri_bas = girdi_bas + 16 * len(veriler)
    yerler, yer = [], veri_bas
    for v in veriler:
        yerler.append(yer)
        yer += len(hizala(v))

    b = dizin(2)
    b += struct.pack('<II', RT_ICON, 0x80000000 | tur_ikon)
    b += struct.pack('<II', RT_GROUP_ICON, 0x80000000 | tur_grup)
    b += dizin(len(resimler))
    for i in range(len(resimler)):
        b += struct.pack('<II', i + 1, 0x80000000 | (dil_bas + dil_boyu * i))
    b += dizin(1) + struct.pack('<II', 1, 0x80000000 | (dil_bas + dil_boyu * len(resimler)))
    for i in range(len(veriler)):
        b += dizin(1) + struct.pack('<II', DIL, girdi_bas + 16 * i)
    yer_duzeltmeleri = []
    for i, v in enumerate(veriler):
        # OffsetToData bağlayıcıda bölümün adresiyle düzeltilir (IMAGE_REL_AMD64_ADDR32NB)
        yer_duzeltmeleri.append(len(b))
        b += struct.pack('<IIII', yerler[i], len(v), 0, 0)
    assert len(b) == veri_bas
    for v in veriler:
        b += hizala(v)

    bolum_yeri = 20 + 40
    duzeltme_yeri = bolum_yeri + len(b)
    sembol_yeri = duzeltme_yeri + 10 * len(yer_duzeltmeleri)
    baslik = struct.pack('<HHIIIHH', 0x8664, 1, 0, sembol_yeri, 1, 0, 0)
    bolum = struct.pack('<8sIIIIIIHHI', b'.rsrc', 0, 0, len(b), bolum_yeri, duzeltme_yeri, 0, len(yer_duzeltmeleri), 0, 0x40000040)
    duzeltmeler = b''.join(struct.pack('<IIH', d, 0, 3) for d in yer_duzeltmeleri)
    sembol = struct.pack('<8sIhHBB', b'.rsrc', 0, 1, 0, 3, 0)
    return baslik + bolum + b + duzeltmeler + sembol + struct.pack('<I', 4)


if __name__ == '__main__':
    r = pngler()
    with open(os.path.join(BURASI, 'simge.ico'), 'wb') as f:
        f.write(ico(r))
    # Linux'ta başlatıcı pencerenin simgesi olarak kullanıcının klasörüne yazar (linux_simge.go)
    with open(os.path.join(BURASI, 'simge-256.png'), 'wb') as f:
        f.write(r[-1])
    with open(os.path.join(BURASI, '..', 'rsrc_windows_amd64.syso'), 'wb') as f:
        f.write(syso(r))
    print('simge.ico, simge-256.png ve rsrc_windows_amd64.syso üretildi')
