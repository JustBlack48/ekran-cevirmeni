package com.irgat.asistan;

import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

// Yeni APK'yi indirir ve Android'in kurulum ekranini acar. Android, imzasi farkli APK'yi kurmaz.
@CapacitorPlugin(name = "Guncelle")
public class GuncellePlugin extends Plugin {
    private static final String ADRES = "https://github.com/JustBlack48/ekran-cevirmeni/releases/latest/download/Irgat.apk";

    @PluginMethod
    public void kur(PluginCall call) {
        if (!getContext().getPackageManager().canRequestPackageInstalls()) {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            getActivity().startActivity(i);
            call.reject("izin", "IZIN");
            return;
        }
        new Thread(() -> {
            HttpURLConnection c = null;
            try {
                File dir = new File(getContext().getCacheDir(), "guncelleme");
                dir.mkdirs();
                File apk = new File(dir, "Irgat.apk");
                c = (HttpURLConnection) new URL(ADRES).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                if (c.getResponseCode() != 200) throw new java.io.IOException("HTTP " + c.getResponseCode());
                long total = c.getContentLength(), n = 0;
                int last = -1;
                try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(apk)) {
                    byte[] b = new byte[65536];
                    int r;
                    while ((r = in.read(b)) > 0) {
                        out.write(b, 0, r);
                        n += r;
                        int p = total > 0 ? (int) (n * 100 / total) : 0;
                        if (p != last) {
                            last = p;
                            notifyListeners("ilerleme", new JSObject().put("yuzde", p));
                        }
                    }
                }
                if (total > 0 && n != total) throw new java.io.IOException("eksik indi");
                Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(u, "application/vnd.android.package-archive");
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getActivity().runOnUiThread(() -> {
                    try { getContext().startActivity(i); call.resolve(); } catch (Exception e) { call.reject(e.getMessage()); }
                });
            } catch (Exception e) {
                call.reject(e.getMessage());
            } finally {
                if (c != null) c.disconnect();
            }
        }).start();
    }
}
