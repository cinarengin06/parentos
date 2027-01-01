package expo.modules.noticereader

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.content.Intent
import android.os.ParcelFileDescriptor
import androidx.exifinterface.media.ExifInterface
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import kotlin.math.max

class NoticeReaderModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("NoticeReader")
    AsyncFunction("portrait") { uri: String ->
      val cache = requireNotNull(appContext.reactContext).cacheDir.canonicalPath
      val file = File(requireNotNull(Uri.parse(uri).path)).canonicalFile
      require(file.path.startsWith(cache + File.separator))
      val options = BitmapFactory.Options().apply { inJustDecodeBounds = true; inSampleSize = 1 }
      BitmapFactory.decodeFile(file.path,options)
      require(options.outWidth > 0 && options.outHeight > 0)
      while (max(options.outWidth,options.outHeight)/options.inSampleSize > 512) options.inSampleSize *= 2
      options.inJustDecodeBounds = false
      val source = requireNotNull(BitmapFactory.decodeFile(file.path,options))
      val scale = minOf(1f,256f / max(source.width,source.height))
      val matrix = android.graphics.Matrix().apply {
        setScale(scale,scale)
        postRotate(ExifInterface(file).rotationDegrees.toFloat())
      }
      val thumb = Bitmap.createBitmap(source,0,0,source.width,source.height,matrix,true)
      try {
        val out = java.io.ByteArrayOutputStream()
        check(thumb.compress(Bitmap.CompressFormat.JPEG,80,out))
        android.util.Base64.encodeToString(out.toByteArray(),android.util.Base64.NO_WRAP)
      } finally {
        if (source !== thumb) source.recycle()
        thumb.recycle()
      }
    }
    AsyncFunction("widgetSnapshot") { snapshot: String ->
      val context = requireNotNull(appContext.reactContext)
      require(snapshot.length < 8000)
      context.getSharedPreferences("planimo.widget",android.content.Context.MODE_PRIVATE).edit().putString("snapshot",snapshot).apply()
      PlanimoWidget.refresh(context)
    }
    AsyncFunction("incoming") {
      val intent = appContext.currentActivity?.intent
      if (intent == null || intent.action != Intent.ACTION_SEND) null
      else {
        intent.action = null
        val clip = intent.clipData
        val sharedText = (intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString()
          ?: if (clip != null && clip.itemCount > 0) clip.getItemAt(0).text?.toString() else null)
          ?.trim()?.takeIf { it.isNotEmpty() }
        if (intent.type?.startsWith("text/") == true) {
          requireNotNull(sharedText).take(20000)
        } else {
          val context = requireNotNull(appContext.reactContext)
          val uri = requireNotNull(intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)
            ?: if (clip != null && clip.itemCount > 0) clip.getItemAt(0).uri else null)
          require(uri.scheme == "content" && uri.authority?.startsWith(context.packageName) == false)
          require(intent.flags and Intent.FLAG_GRANT_READ_URI_PERMISSION != 0)
          val pdf = intent.type == "application/pdf"
          require(pdf || intent.type?.startsWith("image/") == true)
          val file = File.createTempFile("incoming-", if (pdf) ".pdf" else ".img", context.cacheDir)
          try {
            requireNotNull(context.contentResolver.openInputStream(uri)).use { input ->
              file.outputStream().use { output ->
                val bytes = ByteArray(16384)
                var total = 0L
                while (true) {
                  val count = input.read(bytes)
                  if (count < 0) break
                  total += count
                  require(total <= 10485760)
                  output.write(bytes,0,count)
                }
              }
            }
            readFile(file,pdf)
          } finally { file.delete() }
        }
      }
    }
    AsyncFunction("read") { uri: String, pdf: Boolean ->
      val cache = requireNotNull(appContext.reactContext).cacheDir.canonicalPath
      val file = File(requireNotNull(Uri.parse(uri).path)).canonicalFile
      require(file.path.startsWith(cache + File.separator) && file.length() in 1L..10485760L)
      readFile(file,pdf)
    }
  }

  private fun readFile(file: File, pdf: Boolean): String {
      val reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      fun recognize(image: Bitmap, rotation: Int): String {
        try {
          return Tasks.await(reader.process(InputImage.fromBitmap(image, rotation))).text
        } finally { image.recycle() }
      }
      return try {
        if (pdf) {
          ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { fd ->
            PdfRenderer(fd).use { doc ->
              require(doc.pageCount in 1..6)
              (0 until doc.pageCount).joinToString("\n") { index ->
                doc.openPage(index).use { page ->
                  val scale = 2000.0 / max(page.width, page.height)
                  val image = Bitmap.createBitmap(max(1,(page.width*scale).toInt()),max(1,(page.height*scale).toInt()),Bitmap.Config.ARGB_8888)
                  image.eraseColor(Color.WHITE)
                  page.render(image, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                  recognize(image, 0)
                }
              }
            }
          }
        } else {
          val options = BitmapFactory.Options().apply { inJustDecodeBounds = true; inSampleSize = 1 }
          BitmapFactory.decodeFile(file.path, options)
          require(options.outWidth > 0 && options.outHeight > 0)
          while (max(options.outWidth,options.outHeight)/options.inSampleSize > 2600) options.inSampleSize *= 2
          options.inJustDecodeBounds = false
          val rotation = ExifInterface(file).rotationDegrees
          recognize(requireNotNull(BitmapFactory.decodeFile(file.path, options)), rotation)
        }
      } finally { reader.close() }
  }
}
