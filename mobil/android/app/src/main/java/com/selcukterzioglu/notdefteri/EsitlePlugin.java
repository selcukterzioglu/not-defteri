package com.selcukterzioglu.notdefteri;

import android.os.Build;
import android.view.WindowManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;

/**
 * Bilgisayarla eşitleme sırasında yerel ağda bekler: her bağlantıda bir satır gelir, bir satır gider.
 * Satırlar uygulamanın web tarafında şifrelenir; burada yalnız taşınır. Ekran kapanınca dinleme biter.
 */
@CapacitorPlugin(name = "Esitle", permissions = @Permission(alias = "ag", strings = "android.permission.ACCESS_LOCAL_NETWORK"))
public class EsitlePlugin extends Plugin {

    private static final int KAPI = 47800;
    private static final int EN_BUYUK = 100 * 1024 * 1024;

    private volatile ServerSocket sunucu;
    private volatile Socket bag;

    @PluginMethod
    public void baslat(PluginCall call) {
        // Yerel ağ izni Android 17 ile geldi; eskilerde sorulmaz
        if (Build.VERSION.SDK_INT >= 37 && getPermissionState("ag") != PermissionState.GRANTED) {
            requestPermissionForAlias("ag", call, "izinSonucu");
            return;
        }
        ac(call);
    }

    @PermissionCallback
    private void izinSonucu(PluginCall call) {
        if (getPermissionState("ag") == PermissionState.GRANTED) ac(call);
        else call.reject("Yerel ağ izni verilmedi");
    }

    private void ac(PluginCall call) {
        kapat();
        try {
            ServerSocket s = new ServerSocket();
            s.setReuseAddress(true);
            s.bind(new java.net.InetSocketAddress(KAPI));
            sunucu = s;
            ekranAcik(true);
            call.resolve();
        } catch (IOException e) {
            call.reject("Bağlantı beklenemedi", e);
        }
    }

    @PluginMethod
    public void bekle(PluginCall call) {
        ServerSocket s = sunucu;
        if (s == null) {
            call.reject("Dinlenmiyor");
            return;
        }
        new Thread(() -> {
            while (!s.isClosed()) {
                Socket gelen = null;
                try {
                    gelen = s.accept();
                    gelen.setSoTimeout(30_000);
                    String istek = satirOku(gelen.getInputStream());
                    bag = gelen;
                    JSObject sonuc = new JSObject();
                    sonuc.put("istek", istek);
                    call.resolve(sonuc);
                    return;
                } catch (IOException e) {
                    // Yarım kalan bağlantı beklemeyi bitirmez
                    sessizKapat(gelen);
                }
            }
            call.reject("Dinleme bitti");
        }).start();
    }

    private static String satirOku(InputStream akis) throws IOException {
        ByteArrayOutputStream biriken = new ByteArrayOutputStream();
        byte[] parca = new byte[65536];
        int n;
        while ((n = akis.read(parca)) > 0) {
            boolean son = parca[n - 1] == '\n';
            biriken.write(parca, 0, son ? n - 1 : n);
            if (son) return biriken.toString("UTF-8");
            if (biriken.size() > EN_BUYUK) break;
        }
        throw new IOException("Satır tamamlanmadı");
    }

    @PluginMethod
    public void yanitla(PluginCall call) {
        Socket b = bag;
        bag = null;
        if (b == null) {
            call.reject("Bağlantı yok");
            return;
        }
        new Thread(() -> {
            try (Socket kapanacak = b) {
                OutputStream akis = kapanacak.getOutputStream();
                akis.write((call.getString("veri", "") + "\n").getBytes(StandardCharsets.UTF_8));
                akis.flush();
                call.resolve();
            } catch (IOException e) {
                call.reject("Yanıt gönderilemedi", e);
            }
        }).start();
    }

    @PluginMethod
    public void durdur(PluginCall call) {
        kapat();
        call.resolve();
    }

    private static void sessizKapat(java.io.Closeable c) {
        try {
            if (c != null) c.close();
        } catch (IOException ignored) {
            // Zaten kapanıyor
        }
    }

    private void kapat() {
        sessizKapat(sunucu);
        sessizKapat(bag);
        sunucu = null;
        bag = null;
        ekranAcik(false);
    }

    private void ekranAcik(boolean acik) {
        if (getActivity() == null) return;
        getActivity().runOnUiThread(() -> {
            if (acik) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
    }

    @Override
    protected void handleOnDestroy() {
        kapat();
    }
}
