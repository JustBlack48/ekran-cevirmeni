package com.ceviri.ekran

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Rect
import android.graphics.drawable.GradientDrawable
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.Image
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.DisplayMetrics
import android.util.TypedValue
import android.view.Display
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.TextView
import android.widget.Toast
import com.google.android.gms.tasks.Task
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.common.model.DownloadConditions
import com.google.mlkit.nl.translate.TranslateLanguage
import com.google.mlkit.nl.translate.Translation
import com.google.mlkit.nl.translate.TranslatorOptions
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions
import kotlin.math.abs

class OverlayService : Service() {

    companion object {
        const val EXTRA_CODE = "code"
        const val EXTRA_DATA = "data"
        const val ACTION_STOP = "stop"
        @Volatile var running = false
        private const val CHANNEL = "ceviri"
    }

    private val main = Handler(Looper.getMainLooper())
    private lateinit var wm: WindowManager

    private var projection: MediaProjection? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var imageReader: ImageReader? = null
    private var capW = 0
    private var capH = 0

    private var button: TextView? = null
    private lateinit var buttonParams: WindowManager.LayoutParams
    private var resultView: View? = null
    private var busy = false

    private val recognizer =
        TextRecognition.getClient(ChineseTextRecognizerOptions.Builder().build())
    private val translator = Translation.getClient(
        TranslatorOptions.Builder()
            .setSourceLanguage(TranslateLanguage.CHINESE)
            .setTargetLanguage(TranslateLanguage.TURKISH)
            .build()
    )
    private var modelReady = false
    private val chinese = Regex("[\\u3400-\\u9fff]")

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        if (projection != null) return START_NOT_STICKY

        goForeground()

        val code = intent?.getIntExtra(EXTRA_CODE, 0) ?: 0
        @Suppress("DEPRECATION")
        val data = intent?.getParcelableExtra<Intent>(EXTRA_DATA)
        if (data == null) { stopSelf(); return START_NOT_STICKY }

        wm = getSystemService(WindowManager::class.java)
        val mpm = getSystemService(MediaProjectionManager::class.java)
        projection = mpm.getMediaProjection(code, data)
        projection?.registerCallback(object : MediaProjection.Callback() {
            override fun onStop() { main.post { stopSelf() } }
        }, main)

        setupCapture()
        addButton()
        running = true
        prepareModel(showToast = true) {}
        return START_NOT_STICKY
    }

    // ---------- Bildirim (Android bunu zorunlu tutuyor) ----------
    private fun goForeground() {
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL, "Ekran Çevirmeni", NotificationManager.IMPORTANCE_LOW)
        )
        val stopIntent = PendingIntent.getService(
            this, 0,
            Intent(this, OverlayService::class.java).setAction(ACTION_STOP),
            PendingIntent.FLAG_IMMUTABLE
        )
        val n = Notification.Builder(this, CHANNEL)
            .setContentTitle("Ekran Çevirmeni açık")
            .setContentText("Kapatmak için dokun")
            .setSmallIcon(android.R.drawable.ic_menu_view)
            .setContentIntent(stopIntent)
            .setOngoing(true)
            .build()
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
        } else {
            startForeground(1, n)
        }
    }

    // ---------- Ekran görüntüsü ----------
    private fun screenSize(): Triple<Int, Int, Int> {
        val dm = DisplayMetrics()
        val display = getSystemService(DisplayManager::class.java).getDisplay(Display.DEFAULT_DISPLAY)
        @Suppress("DEPRECATION")
        display.getRealMetrics(dm)
        return Triple(dm.widthPixels, dm.heightPixels, dm.densityDpi)
    }

    @SuppressLint("WrongConstant")
    private fun setupCapture() {
        val (w, h, dpi) = screenSize()
        capW = w; capH = h
        imageReader = ImageReader.newInstance(w, h, PixelFormat.RGBA_8888, 2)
        virtualDisplay = projection?.createVirtualDisplay(
            "ceviri", w, h, dpi,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
            imageReader!!.surface, null, null
        )
    }

    /** Telefon yan/dik çevrildiyse yakalama boyutunu güncelle. */
    @SuppressLint("WrongConstant")
    private fun matchRotation(): Boolean {
        val (w, h, dpi) = screenSize()
        if (w == capW && h == capH) return false
        val old = imageReader
        val fresh = ImageReader.newInstance(w, h, PixelFormat.RGBA_8888, 2)
        imageReader = fresh
        virtualDisplay?.resize(w, h, dpi)
        virtualDisplay?.surface = fresh.surface
        old?.close()
        capW = w; capH = h
        return true
    }

    private fun imageToBitmap(img: Image): Bitmap {
        val plane = img.planes[0]
        val pixelStride = plane.pixelStride
        val rowPadding = plane.rowStride - pixelStride * img.width
        val padded = Bitmap.createBitmap(
            img.width + rowPadding / pixelStride, img.height, Bitmap.Config.ARGB_8888
        )
        padded.copyPixelsFromBuffer(plane.buffer)
        return if (rowPadding == 0) padded
        else Bitmap.createBitmap(padded, 0, 0, img.width, img.height)
    }

    // ---------- TR butonu ----------
    private fun overlayType() = WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY

    @SuppressLint("ClickableViewAccessibility")
    private fun addButton() {
        val d = resources.displayMetrics.density
        // Küçük buton: 32dp (yaklaşık bir parmak ucu), yarı saydam
        val size = (32 * d).toInt()
        val b = TextView(this).apply {
            text = "TR"
            setTextColor(Color.WHITE)
            textSize = 10f
            gravity = Gravity.CENTER
            alpha = 0.75f
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(0xCCE30A17.toInt())
                setStroke((1 * d).toInt(), Color.WHITE)
            }
        }
        buttonParams = WindowManager.LayoutParams(
            size, size, overlayType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = (8 * d).toInt()
            y = (120 * d).toInt()
        }

        var downX = 0f; var downY = 0f; var startX = 0; var startY = 0; var moved = false
        b.setOnTouchListener { _, e ->
            when (e.action) {
                MotionEvent.ACTION_DOWN -> {
                    downX = e.rawX; downY = e.rawY
                    startX = buttonParams.x; startY = buttonParams.y
                    moved = false
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = e.rawX - downX; val dy = e.rawY - downY
                    if (abs(dx) > 8 * d || abs(dy) > 8 * d) moved = true
                    if (moved) {
                        buttonParams.x = startX + dx.toInt()
                        buttonParams.y = startY + dy.toInt()
                        wm.updateViewLayout(b, buttonParams)
                    }
                }
                MotionEvent.ACTION_UP -> if (!moved) onButtonTap()
            }
            true
        }
        wm.addView(b, buttonParams)
        button = b
    }

    private fun bringButtonToFront() {
        val b = button ?: return
        wm.removeView(b)
        wm.addView(b, buttonParams)
    }

    // ---------- Çeviri akışı ----------
    private fun onButtonTap() {
        if (busy) return
        if (resultView != null) { removeResult(); return }
        busy = true
        button?.text = "…"
        val wait = if (matchRotation()) 500L else 150L
        // Buton kendi altındaki yazıyı kapatmasın diye bir anlığına gizle
        button?.visibility = View.INVISIBLE
        main.postDelayed({ grab() }, wait)
    }

    private fun grab() {
        val img = try { imageReader?.acquireLatestImage() } catch (e: Exception) { null }
        button?.visibility = View.VISIBLE
        if (img == null) { finish("Görüntü alınamadı, tekrar dene"); return }
        val bmp = try { imageToBitmap(img) } finally { img.close() }

        recognizer.process(InputImage.fromBitmap(bmp, 0))
            .addOnSuccessListener { result ->
                val blocks = result.textBlocks.filter {
                    it.boundingBox != null && chinese.containsMatchIn(it.text)
                }
                if (blocks.isEmpty()) { finish("Ekranda Çince yazı bulunamadı"); return@addOnSuccessListener }

                prepareModel(showToast = false) { ok ->
                    if (!ok) { finish("Türkçe paket inmedi. İnterneti açıp tekrar dene"); return@prepareModel }
                    val tasks: List<Task<String>> = blocks.map {
                        translator.translate(it.text.replace("\n", " "))
                    }
                    Tasks.whenAllComplete(tasks).addOnCompleteListener {
                        val items = blocks.indices.map { i ->
                            val t = tasks[i]
                            Triple(
                                blocks[i].boundingBox!!,
                                if (t.isSuccessful) t.result else blocks[i].text,
                                blocks[i].lines.size.coerceAtLeast(1)
                            )
                        }
                        showResult(items)
                        finish(null)
                    }
                }
            }
            .addOnFailureListener { finish("Yazı okunamadı, tekrar dene") }
    }

    private fun finish(message: String?) {
        busy = false
        button?.text = if (resultView != null) "X" else "TR"
        if (message != null) Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
    }

    private fun prepareModel(showToast: Boolean, done: (Boolean) -> Unit) {
        if (modelReady) { done(true); return }
        if (showToast) {
            Toast.makeText(this, "Türkçe paket hazırlanıyor (ilk sefer internet gerekli)", Toast.LENGTH_LONG).show()
        }
        translator.downloadModelIfNeeded(DownloadConditions.Builder().build())
            .addOnSuccessListener { modelReady = true; done(true) }
            .addOnFailureListener { done(false) }
    }

    // ---------- Çeviriyi ekranda göster ----------
    private fun showResult(items: List<Triple<Rect, String, Int>>) {
        val root = FrameLayout(this)
        val d = resources.displayMetrics.density
        val padH = (4 * d).toInt()

        for ((box, text, lines) in items) {
            val tv = TextView(this).apply {
                this.text = text
                setTextColor(Color.WHITE)
                val px = (box.height().toFloat() / lines * 0.62f).coerceIn(11 * d, 26 * d)
                setTextSize(TypedValue.COMPLEX_UNIT_PX, px)
                setPadding(padH, padH / 2, padH, padH / 2)
                background = GradientDrawable().apply {
                    cornerRadius = 6 * d
                    setColor(0xE6101820.toInt())
                }
            }
            val lp = FrameLayout.LayoutParams(
                maxOf(box.width() + 2 * padH, (90 * d).toInt()),
                FrameLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                leftMargin = (box.left - padH).coerceAtLeast(0)
                topMargin = (box.top - padH / 2).coerceAtLeast(0)
            }
            root.addView(tv, lp)
        }
        root.setOnClickListener { removeResult() }

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            overlayType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            if (Build.VERSION.SDK_INT >= 28) {
                layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }
        wm.addView(root, params)
        resultView = root
        bringButtonToFront()
    }

    private fun removeResult() {
        resultView?.let { try { wm.removeView(it) } catch (_: Exception) {} }
        resultView = null
        button?.text = "TR"
    }

    override fun onDestroy() {
        running = false
        removeResult()
        button?.let { try { wm.removeView(it) } catch (_: Exception) {} }
        button = null
        virtualDisplay?.release()
        imageReader?.close()
        projection?.stop()
        projection = null
        recognizer.close()
        translator.close()
        super.onDestroy()
    }
}
