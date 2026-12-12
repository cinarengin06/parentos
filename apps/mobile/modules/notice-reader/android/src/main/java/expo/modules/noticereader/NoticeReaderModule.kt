package expo.modules.noticereader

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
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
    AsyncFunction("read") { uri: String, pdf: Boolean ->
      val cache = requireNotNull(appContext.reactContext).cacheDir.canonicalPath
      val file = File(requireNotNull(Uri.parse(uri).path)).canonicalFile
      require(file.path.startsWith(cache + File.separator) && file.length() in 1L..10485760L)
      val reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      fun recognize(image: Bitmap, rotation: Int): String {
        try {
          return Tasks.await(reader.process(InputImage.fromBitmap(image, rotation))).text
        } finally { image.recycle() }
      }
      try {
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
}
