import WidgetKit
import SwiftUI
private let group = "group.com.lunaacademy.planimo.widget"
struct PlanEntry: TimelineEntry {
 let date: Date
 let label: String
 let text: String
}
struct Provider: TimelineProvider {
 func placeholder(in context: Context) -> PlanEntry { PlanEntry(date:Date(),label:"Günlük aile planı",text:"Planı görmek için planO’yu aç.") }
 func getSnapshot(in context: Context, completion: @escaping (PlanEntry) -> Void) { completion(read()) }
 func getTimeline(in context: Context, completion: @escaping (Timeline<PlanEntry>) -> Void) {
   completion(Timeline(entries:[read()],policy:.after(Date().addingTimeInterval(1800))))
 }
 func read() -> PlanEntry {
   let format=DateFormatter();format.dateFormat="yyyy-MM-dd";format.timeZone=TimeZone(identifier:"Europe/Istanbul")
   guard let raw=UserDefaults(suiteName:group)?.string(forKey:"snapshot"),let data=raw.data(using:.utf8),
     let json=(try? JSONSerialization.jsonObject(with:data)) as? [String:Any],
     json["date"] as? String == format.string(from:Date())
   else {return PlanEntry(date:Date(),label:"Günlük aile planı",text:"Planı yenilemek için planO’yu aç.")}
   return PlanEntry(date:Date(),label:json["label"] as? String ?? "Bugün",text:json["text"] as? String ?? "")
 }
}

struct PlanView: View {
 let entry: PlanEntry
 var body: some View {
   VStack(alignment:.leading,spacing:8){
     (Text("plan").foregroundColor(Color(red:1,green:0.96,blue:0.9)) + Text("O").foregroundColor(Color(red:1,green:0.59,blue:0.235))).font(.system(size:22,weight:.bold,design:.rounded))
     Text(entry.label).font(.caption).foregroundColor(Color(red:1,green:0.7,blue:0.49))
     Text(entry.text).font(.system(size:13)).foregroundColor(.white).lineLimit(6)
     Spacer(minLength:0)
     Text("Takvimi aç →").font(.caption).foregroundColor(.yellow)
   }.padding(16).frame(maxWidth:.infinity,maxHeight:.infinity,alignment:.topLeading)
    .background(Color(red:0.059,green:0.169,blue:0.298))
    .widgetURL(URL(string:"parentos://"))
 }
}
@main
struct PlanimoWidget: Widget {
 var body: some WidgetConfiguration {
   StaticConfiguration(kind:"PlanimoDaily",provider:Provider()){ entry in
     if #available(iOSApplicationExtension 17.0,*) {
       PlanView(entry:entry).containerBackground(for:.widget){Color(red:0.059,green:0.169,blue:0.298)}
     } else { PlanView(entry:entry) }
   }.configurationDisplayName("planO").description("Bugünün işleri ve yarının hazırlıkları.")
    .supportedFamilies([.systemSmall,.systemMedium])
 }
}
