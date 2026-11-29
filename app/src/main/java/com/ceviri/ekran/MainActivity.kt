package com.ceviri.ekran

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast

class MainActivity : Activity() {

    private val requestCapture = 1001

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val pad = (24 * resources.displayMetrics.density).toInt()
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(pad, pad, pad, pad)
        }

        val info = TextView(this).apply {
            textSize = 17f
            text = """
                1) "Başlat"a bas.
                2) "Diğer uygulamaların üzerinde göster" iznini aç ve geri dön, sonra yine "Başlat"a bas.
                3) Ekran kaydı sorulunca "Tüm ekran"ı seç ve onayla.
                4) Ekranda kırmızı "TR" butonu çıkar. Oyunu aç.
                5) Çevirmek istediğin ekranda "TR"ye dokun. Çeviriyi kapatmak için ekrana bir kez dokun.

                İlk çeviride Türkçe paket iner (yaklaşık 30 MB), o an internet açık olsun.
                Butonu parmağınla sürükleyip istediğin yere taşıyabilirsin.
            """.trimIndent()
        }

        val start = Button(this).apply {
            text = "Başlat"
            setOnClickListener { begin() }
        }
        val stop = Button(this).apply {
            text = "Durdur"
            setOnClickListener {
                startService(Intent(this@MainActivity, OverlayService::class.java)
                    .setAction(OverlayService.ACTION_STOP))
            }
        }

        layout.addView(info)
        layout.addView(start)
        layout.addView(stop)
        setContentView(layout)

        if (Build.VERSION.SDK_INT >= 33) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        }
    }

    private fun begin() {
        if (!Settings.canDrawOverlays(this)) {
            Toast.makeText(this, "Bu uygulamaya izin verip geri dön", Toast.LENGTH_LONG).show()
            startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:$packageName")))
            return
        }
        if (OverlayService.running) {
            Toast.makeText(this, "Zaten çalışıyor, oyunu açabilirsin", Toast.LENGTH_SHORT).show()
            return
        }
        val mpm = getSystemService(MediaProjectionManager::class.java)
        @Suppress("DEPRECATION")
        startActivityForResult(mpm.createScreenCaptureIntent(), requestCapture)
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        @Suppress("DEPRECATION")
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != requestCapture) return
        if (resultCode != RESULT_OK || data == null) {
            Toast.makeText(this, "Ekran izni verilmedi", Toast.LENGTH_SHORT).show()
            return
        }
        val i = Intent(this, OverlayService::class.java)
            .putExtra(OverlayService.EXTRA_CODE, resultCode)
            .putExtra(OverlayService.EXTRA_DATA, data)
        startForegroundService(i)
        Toast.makeText(this, "Hazır! Şimdi oyunu aç.", Toast.LENGTH_LONG).show()
        moveTaskToBack(true)
    }
}
