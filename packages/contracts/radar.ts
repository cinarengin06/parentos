export const opportunities = [
  {title:'TÜBİTAK 2204-B', topic:'Bilim', min:5, max:8, until:'2027-02-10',
   note:'Ortaokul araştırma projeleri yarışması. Danışmanınla proje rehberini incele.',
   url:'https://tubitak.gov.tr/tr/yarismalar/2204-b-ortaokul-ogrencileri-arastirma-projeleri-yarismasi'},
  {title:'TEKNOFEST yarışmaları',topic:'Yarışma',min:1,max:8,until:null,
   note:'Eğitim seviyesine göre yarışmaları ve başvuru koşullarını kontrol et.',
   url:'https://www.teknofest.org/tr/yarismalar/'},
  {title:'DENEYAP Teknoloji Atölyeleri',topic:'Teknoloji',min:1,max:8,until:null,
   note:'Şehrindeki atölyeleri, uygun sınıfları ve öğrenci seçme takvimini incele.',
   url:'https://www.deneyap.org/tr/'},
];
export function radar(today:string,grade?:number,topic=''){
 return opportunities.filter(o=>(!o.until||o.until>=today)&&(!grade||grade>=o.min&&grade<=o.max)&&(!topic||topic===o.topic));
}
