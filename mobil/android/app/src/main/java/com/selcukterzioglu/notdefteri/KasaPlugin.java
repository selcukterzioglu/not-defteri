package com.selcukterzioglu.notdefteri;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Uygulamanın dosyaları (özel klasör, yarım yazma olmaz), parolasız kullanımda dosya anahtarının
 * Android Keystore ile saklanması ve yedeğin kullanıcının seçtiği yere kaydedilmesi.
 */
@CapacitorPlugin(name = "Kasa")
public class KasaPlugin extends Plugin {

    private static final String TAKMA_AD = "not-defteri";

    private AtomicFile dosya(PluginCall call) {
        String ad = call.getString("ad", "");
        if (!ad.matches("[a-z]+")) throw new IllegalArgumentException("Geçersiz ad");
        return new AtomicFile(new File(getContext().getFilesDir(), ad + ".json"));
    }

    @PluginMethod
    public void oku(PluginCall call) {
        AtomicFile f = dosya(call);
        JSObject sonuc = new JSObject();
        // Yarım kalan yazmada yalnız yedek kopya bulunabilir; readFully onu geri getirir
        try {
            sonuc.put("metin", new String(f.readFully(), StandardCharsets.UTF_8));
        } catch (java.io.FileNotFoundException e) {
            // Kayıt yok: metin alanı boş kalır
        } catch (IOException e) {
            call.reject("Dosya okunamadı", e);
            return;
        }
        call.resolve(sonuc);
    }

    @PluginMethod
    public void yaz(PluginCall call) {
        AtomicFile f = dosya(call);
        FileOutputStream akis = null;
        try {
            akis = f.startWrite();
            akis.write(call.getString("metin", "").getBytes(StandardCharsets.UTF_8));
            f.finishWrite(akis);
            call.resolve();
        } catch (IOException e) {
            if (akis != null) f.failWrite(akis);
            call.reject("Dosya yazılamadı", e);
        }
    }

    @PluginMethod
    public void sil(PluginCall call) {
        AtomicFile f = dosya(call);
        f.delete();
        if (f.getBaseFile().exists()) call.reject("Dosya silinemedi");
        else call.resolve();
    }

    private SharedPreferences ayarlar() {
        return getContext().getSharedPreferences("kasa", 0);
    }

    private SecretKey cihazAnahtari() throws Exception {
        KeyStore depo = KeyStore.getInstance("AndroidKeyStore");
        depo.load(null);
        SecretKey var = (SecretKey) depo.getKey(TAKMA_AD, null);
        if (var != null) return var;
        KeyGenerator uretici = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        uretici.init(new KeyGenParameterSpec.Builder(TAKMA_AD, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build());
        return uretici.generateKey();
    }

    /** Boş anahtar saklı olanı siler. */
    @PluginMethod
    public void anahtarSakla(PluginCall call) {
        String anahtar = call.getString("anahtar", "");
        try {
            if (anahtar.isEmpty()) {
                ayarlar().edit().clear().commit();
            } else {
                Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
                c.init(Cipher.ENCRYPT_MODE, cihazAnahtari());
                String kapali = Base64.encodeToString(c.doFinal(anahtar.getBytes(StandardCharsets.UTF_8)), Base64.NO_WRAP);
                String iv = Base64.encodeToString(c.getIV(), Base64.NO_WRAP);
                if (!ayarlar().edit().putString("iv", iv).putString("anahtar", kapali).commit()) throw new IOException("Yazılamadı");
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Anahtar saklanamadı", e);
        }
    }

    /** Saklı anahtar yoksa ya da açılamıyorsa boş döner; kullanıcıdan istenir. */
    @PluginMethod
    public void anahtarAl(PluginCall call) {
        JSObject sonuc = new JSObject();
        String kapali = ayarlar().getString("anahtar", null);
        if (kapali != null) {
            try {
                Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
                c.init(Cipher.DECRYPT_MODE, cihazAnahtari(),
                    new GCMParameterSpec(128, Base64.decode(ayarlar().getString("iv", ""), Base64.NO_WRAP)));
                sonuc.put("anahtar", new String(c.doFinal(Base64.decode(kapali, Base64.NO_WRAP)), StandardCharsets.UTF_8));
            } catch (Exception e) {
                android.util.Log.w("Kasa", "Saklı anahtar açılamadı", e);
            }
        }
        call.resolve(sonuc);
    }

    /** Kameradan çekilen öğrenci fotoğrafının geçici kopyası şifresizdir; uygulamaya alınınca silinir. */
    static void gecicileriSil(android.content.Context baglam) {
        File klasor = baglam.getExternalFilesDir(android.os.Environment.DIRECTORY_PICTURES);
        File[] dosyalar = klasor == null ? null : klasor.listFiles();
        if (dosyalar != null) for (File f : dosyalar) f.delete();
    }

    @PluginMethod
    public void gecicileriSil(PluginCall call) {
        gecicileriSil(getContext());
        call.resolve();
    }

    /** Ekrandaki sayfanın @media print görünümünü Android'in yazdırma penceresine verir ("PDF olarak kaydet"). */
    @PluginMethod
    public void yazdir(PluginCall call) {
        String ad = call.getString("ad", "Rapor");
        getActivity().runOnUiThread(() -> {
            try {
                PrintManager yonetici = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                PrintAttributes ozellik = new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build();
                yonetici.print(ad, getBridge().getWebView().createPrintDocumentAdapter(ad), ozellik);
                call.resolve();
            } catch (Exception e) {
                call.reject("Yazdırılamadı", e);
            }
        });
    }

    @PluginMethod
    public void dosyaKaydet(PluginCall call) {
        Intent istek = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        istek.addCategory(Intent.CATEGORY_OPENABLE);
        istek.setType(call.getString("tur", "application/zip"));
        istek.putExtra(Intent.EXTRA_TITLE, call.getString("ad", "yedek.zip"));
        startActivityForResult(call, istek, "kaydedildi");
    }

    @ActivityCallback
    private void kaydedildi(PluginCall call, ActivityResult sonuc) {
        if (call == null) return;
        JSObject yanit = new JSObject();
        Intent veri = sonuc.getData();
        if (sonuc.getResultCode() != Activity.RESULT_OK || veri == null || veri.getData() == null) {
            yanit.put("kaydedildi", false);
            call.resolve(yanit);
            return;
        }
        try (OutputStream akis = getContext().getContentResolver().openOutputStream(veri.getData(), "wt")) {
            akis.write(Base64.decode(call.getString("icerik", ""), Base64.DEFAULT));
            yanit.put("kaydedildi", true);
            call.resolve(yanit);
        } catch (Exception e) {
            call.reject("Dosya kaydedilemedi", e);
        }
    }
}
