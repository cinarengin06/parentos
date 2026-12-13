import "./reader";
import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Planner,demoStore} from '../../apps/mobile/src/Planner';
import {offset} from '../../packages/contracts/calendar';

const scenarios=[
 ['1','Duyurudan görev çıkar','Plan → ＋ Duyuru → Örnek duyuruyu kullan → Önerileri incele. Dört satırı kontrol et. Bir tarihi değiştir, bir öneriyi çıkar ve onayla. Takvimde kalanları bul.'],
 ['1','Belirsiz tarihi kontrol et','＋ Duyuru alanına “Yarın izin formunu imzala” yaz. Önerileri incele. Tarih girmeden veya Tarihsiz bırak seçmeden kaydedememelisin.'],
 ['2','Sınav etiketini dene','＋ Duyuru → Örnek duyuruyu kullan → Önerileri incele. Matematik yazılısında Sınav seçili olmalı. Kategoriyi değiştirip geri al. Önerileri kaydet veya Duyuruya dön.'],
 ['2','PDF ve fotoğraftan metin oku','Plan → ＋ Duyuru → PDF veya görsel seç. Bir örnek PDF, PNG veya JPEG seç. Metni ve tarihleri kontrol et, ardından Önerileri incele. Dosya tarayıcıda işlenir.'],
 ['3','Takvim ve hatırlatma','Plan → Takvim → Yalnızca sınavlar. Turuncu noktalı bir gün seç. Hatırlatmayı dene, ardından kaldır. Bu işlem telefona bildirim göndermez.'],
 ['4','Görevi tamamla ve geri al','Plan → Bugün. Gecikenler bölümündeki işi tamamla. Bitenler sekmesine geç, Geri al ile tekrar bekleyenlere taşı.'],
 ['4','Çalışma planı hazırla','Plan → 7 gün → Haftalık çalışma planı öner. Günleri kontrol et ve Vazgeç. Hazırlıkları kaydettiysen aynı adımlar tekrar önerilmez.'],
 ['5','Gözlem ekle ve sil','Gelişim → Deniz → Sosyal → Gözlem ekle. Hazır bir örnek seçip kaydet. Ekin’e geçince görünmemeli. Deniz’e geri dön, eklediğin notu sil ve onayla.'],
 ['6','Öğretmen görüşmesi','Gelişim → Deniz → Öğretmen görüşmesine hazırlan. Dört alanın sorularına bak. Günlüğe dönüp Ekin’i seç. Ekin’in örnekleri farklı olmalı.'],
 ['7','Gelecek haftayı incele','Plan → Haftalık özet ve gelecek hafta. Bekleyenleri incele. Günü aç ile takvime geç. Yalnız açık sınavlar için eksik hazırlıklar önerilir.']
];

function makeStore(){
 const store=demoStore();
 const today=new Date(Date.now()+10800000).toISOString().slice(0,10);
 const list=store.list;
 const ready=store.save([
  {title:'Kütüphane kitabını iade et',category:'Ödev',date:offset(today,-1)},
  {title:'Gezi ücretini kontrol et',category:'Ödeme',date:null},
  {title:'Okul şenliği',category:'Etkinlik',date:offset(today,3)},
  {title:'Türkçe sınavı',category:'Sınav',date:offset(today,7)}
 ]);
 return {...store,list:async()=>{await ready;return list()}};
}

function Preview(){
 const [store]=useState(makeStore);
 const [pick,setPick]=useState(null);
 const [open,setOpen]=useState(true);
 const [marks,setMarks]=useState({});
 const choose=i=>{setPick(i);setOpen(false);window.scrollTo(0,0)};
 const mark=value=>{setMarks({...marks,[pick]:value});setOpen(true);window.scrollTo(0,0)};
 return <>
  <header><strong>Parent<span>OS</span></strong><button onClick={()=>setOpen(!open)}>{open?'Planı göster':'Test menüsü'} · {Object.keys(marks).length}/{scenarios.length}</button></header>
  {open?<section>
   <h1>Hangi akışı denemek istersin?</h1>
   <p>Bir test seç, adımları uygulamada izle. Sonucu üstten işaretle. Test menüsünü açınca deneme kayıtların korunur.</p>
   {scenarios.map(([sprint,title],i)=><button className="scenario" key={i} onClick={()=>choose(i)}><small>S{sprint}</small>{title}<b>{marks[i]||'›'}</b></button>)}
   <aside><strong>Bu tarayıcıda çalışmayanlar</strong><p>Sprint 0 giriş, e-posta doğrulaması ve ilk profil kurulumu bu demoda yok. Supabase kaydı ve gerçek bildirim için kurulu sürüm gerekiyor.</p></aside>
   <p>Yalnız örnek veri kullan. Yenileyince notlar, görevler ve işaretler sıfırlanır.</p>
   <button onClick={()=>{if(confirm('Deneme kayıtları ve işaretler sıfırlansın mı?'))location.reload()}}>Demoyu sıfırla</button>
  </section>:pick!==null&&<aside>
    <strong>{pick+1}. {scenarios[pick][1]}</strong><p>{scenarios[pick][2]}</p>
    <div className="controls"><button onClick={()=>mark('Geçti')}>Geçti</button><button onClick={()=>mark('Sorun')}>Sorun var</button><button onClick={()=>choose(null)}>Gizle</button></div>
  </aside>}
  <div hidden={open}><Planner demo store={store}/></div>
 </>;
}
createRoot(document.getElementById('app')).render(<Preview/>);
