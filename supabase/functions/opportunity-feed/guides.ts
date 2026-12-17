// Official program directories. These links do not assert that applications are open.
export const guides=[
 {title:'TÜBİTAK 2204-B · Ortaokul proje yarışması',topic:'Yarışma',min:5,max:8,
  url:'https://tubitak.gov.tr/tr/yarismalar/2204-b-ortaokul-ogrencileri-arastirma-projeleri-yarismasi'},
 {title:'TÜBİTAK 2204-A · Lise proje yarışması',topic:'Yarışma',min:9,max:12,
  url:'https://tubitak.gov.tr/tr/yarismalar/2204-lise-ogrencileri-arastirma-projeleri-yarismasi'},
 {title:'TEKNOFEST · Sınıfına göre yarışmaları keşfet',topic:'Yarışma',min:1,max:12,
  url:'https://teknofest.org/tr/yarismalar/'},
 {title:'UWC · Yurt dışında lise ve burs koşulları',topic:'Burs',min:10,max:11,
  url:'https://tr.uwc.org/uygunluk-kriterleri/'},
 {title:'AFS Türkiye · Yurt dışı lise burs olanakları',topic:'Burs',min:9,max:12,
  url:'https://www.turkkulturvakfi.org.tr/burs-olanaklari/'},
].map(item=>({...item,kind:'guide',note:'Program rehberi. Başvuru dönemi ve koşullarını resmî kaynaktan kontrol et.',
 until:null,city:null,minAge:null,maxAge:null}));
