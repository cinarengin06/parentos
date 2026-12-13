# ParentOS • Tasarım iş listesi

Bu liste kabul hedefleridir. Gerçekleşen sonuçları her sürümde cihaz ve ekran görüntüsüyle kaydet.

1. Tema ve bileşenler. 320 ve 390 genişlikte görev satırı, büyük yazı ve odak sırası.
2. Planner ve FamilyPlanner. İki çocuk arasında geçiş, haftalık hazırlık ve aynı gün çakışma senaryosu.
3. Belge aktarımı. Veli izni, okunamayan sayfa, yinelenen görev ve elle düzeltme.
4. MonthView ve Growth. Tarihe geri dönüş, eksik veri ve kişisel gelişim anlatımı.
5. iPhone ve Android. Çevrimdışı dönüş, bildirim izinleri, ekran okuyucu ve karanlık tema. Onaylı tasarım paketiyle karşılaştır.

## Smart Inbox V2 – Semantic Document Intelligence • 13 Aralık 2026

Veli okul mesajını bir kez inceler ve hangi işlerin plana gireceğine karar verir. Başarı ölçütleri SEBİT örneğinde iki zorunlu kart, bir kapalı öneri, ikinci yüklemede sıfır yeni kayıt ve onay öncesinde sıfır yazmadır. Gerçek kullanımda düzeltme oranı ile onaya kadar geçen süre henüz ölçülmedi.

| Sprint | Sorun ve değişiklik | Kontrol ve kalan iş |
|---|---|---|
| UI-0 | Giriş, öğrenci kurulumu, plan, duyuru ve profil akışlarını envantere aldık. Öncelik yanlış kayıt, ardından görünmeyen eylem ve yoğun ekranlar. Ortak Design ve Glyph bileşenleri kullanıldı. | Paketin README dosyası ve sekiz görseli incelendi. Birebir piksel eşleşmesi ölçülmedi. |
| UI-1 | Bugün ekranında aile seçimi, durum, yedi gün ve Inbox erişimi. Beş alt sekme. | Mobil genişlikte Bugün ve Inbox geçişi incelendi. |
| UI-2 | Parçalanan OCR sonuçlarının yerine tek özet, düzenlenebilir kartlar, ayrı öneriler ve sabit onay. | Deniz örneğinde bir ödev ve bir güncelleme. Tekrarda ikisi de devre dışı. |
| UI-3 | Plan görünümleri ve filtreler. Ay görünümünde başlangıçla sınırlı işaretleme aralığa genişletildi. | Tarih değişimi ve belirsiz eşleşme testleri geçti. Tüm filtre kombinasyonları denenmedi. |
| UI-4 | Aile satırları sadeleştirildi. Öğrenci seçimi, sorumlu ve ilk öğrenci akışı. | İki öğrenci ayrımı ve geçersiz atama izole testte. İkinci ebeveyn daveti kapsamda açık. |
| UI-5 | Açık ve koyu renkler, seçim rolleri, dar ekranda alt alta eski ve yeni tarihler. | Tarayıcı erişilebilirlik ağacı kontrol edildi. VoiceOver ve büyük metin cihaz testi bekliyor. |
| UI-6 | TypeScript ve 39 otomatik test geçti. iOS paketi Metro ile üretildi. | 390 × 844 React Native Web incelemesi yapıldı. Fiziksel iPhone ve Android ekran karşılaştırması yapılmadı. |

## Tekrar üretim

Node 22 ile kökte npm ci, npm test ve npm run typecheck çalıştır. apps/mobile içinde npx expo start --go --lan ile aynı ağdaki iPhone'da aç. Hesapsız dene → Smart Inbox → Deniz → SEBİT örneğini dene. Sınav değişikliğini seçip onayla. Plan'da 8–9 Aralık yerine 14–18 Aralık 2026 ve tarihsiz tek ödev beklenir. Öneri eklenmemeli. Aynı duyuruyu tekrar dene.

Web dosya testinde PNG ve JPEG, taranmış PDF, iki sayfalık metin PDF ve boş PNG kullanıldı. İki sayfada 21 Aralık sınavı ve 22 Aralık malzeme kartı görüldü. Boş PNG tekrar seçim sundu. Yedi sayfa sınırı aştı. Sözleşme testleri ayrıca çoklu olay, değişiklik, iptal, tarihsiz ödev, ödeme ve izinli gezi, salt bilgi, tekrar ve iki öğrenci senaryolarını kapsıyor. Bunlar gerçek okul belgelerinde doğruluk oranı vermez.

Expo Go metin akışını destekler. Native dosya okuma için özel modül içeren iOS derlemesi gerekir. Yerel Türkçe kurallar ve sınıflandırıcı kullanılır. Serbest biçimli çok dilli model, işletim sistemi paylaşım girişi ve fiziksel cihazda şifreli arşiv doğrulaması açıktır.
