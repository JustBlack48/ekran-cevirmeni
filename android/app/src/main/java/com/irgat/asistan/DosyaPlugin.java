package com.irgat.asistan;

import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

// Uretilen dosyayi Indirilenler'e kaydeder, acar ve paylasir.
@CapacitorPlugin(name = "Dosya")
public class DosyaPlugin extends Plugin {
    @PluginMethod
    public void kaydet(PluginCall call) {
        try {
            String ad = new File(call.getString("ad", "dosya")).getName(), mime = call.getString("mime", "application/octet-stream");
            byte[] veri = Base64.decode(call.getString("veri", ""), Base64.DEFAULT);
            Uri uri;
            if (Build.VERSION.SDK_INT >= 29) {
                ContentResolver r = getContext().getContentResolver();
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, ad);
                v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Irgat");
                uri = r.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) throw new java.io.IOException("kayit acilamadi");
                try (OutputStream o = r.openOutputStream(uri)) { o.write(veri); }
            } else {
                File d = new File(getContext().getCacheDir(), "dosyalar");
                d.mkdirs();
                File f = new File(d, ad);
                try (OutputStream o = new FileOutputStream(f)) { o.write(veri); }
                uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            }
            call.resolve(new JSObject().put("uri", uri.toString()));
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void ac(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(Uri.parse(call.getString("uri", "")), call.getString("mime"));
        baslat(call, i);
    }

    @PluginMethod
    public void paylas(PluginCall call) {
        Uri u = Uri.parse(call.getString("uri", ""));
        Intent i = new Intent(Intent.ACTION_SEND);
        i.setType(call.getString("mime"));
        i.putExtra(Intent.EXTRA_STREAM, u);
        i.setClipData(android.content.ClipData.newRawUri("", u));
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        baslat(call, Intent.createChooser(i, call.getString("ad")));
    }

    private void baslat(PluginCall call, Intent i) {
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            getActivity().startActivity(i);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("uygulama yok", "UYGULAMA_YOK");
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }
}
