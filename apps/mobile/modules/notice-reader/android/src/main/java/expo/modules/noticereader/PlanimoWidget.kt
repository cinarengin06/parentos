package expo.modules.noticereader
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.widget.RemoteViews
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

class PlanimoWidget:AppWidgetProvider(){
 override fun onUpdate(context:Context,manager:AppWidgetManager,ids:IntArray){
  val prefs=context.getSharedPreferences("planimo.widget",Context.MODE_PRIVATE)
  val raw=prefs.getString("snapshot",null)
  val format=SimpleDateFormat("yyyy-MM-dd",Locale.US).apply{timeZone=TimeZone.getTimeZone("Europe/Istanbul")}
  val today=format.format(Date())
  val data=try{JSONObject(raw?:"{}")}catch(_:Exception){JSONObject()}
  for(id in ids){
   val view=RemoteViews(context.packageName,R.layout.planimo_widget)
   val current=data.optString("date")==today
   view.setTextViewText(R.id.planimo_date,if(current) data.optString("label","Bugün") else "Günlük aile planı")
   view.setTextViewText(R.id.planimo_tasks,if(current)data.optString("text") else "Planı yenilemek için Planimo’yu aç.")
   context.packageManager.getLaunchIntentForPackage(context.packageName)?.let{
    val pending=PendingIntent.getActivity(context,0,it,PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    view.setOnClickPendingIntent(R.id.planimo_root,pending)
   }
   manager.updateAppWidget(id,view)
  }
 }
 companion object{
  fun refresh(context:Context){
   val manager=AppWidgetManager.getInstance(context)
   val ids=manager.getAppWidgetIds(ComponentName(context,PlanimoWidget::class.java))
   PlanimoWidget().onUpdate(context,manager,ids)
  }
 }
}
