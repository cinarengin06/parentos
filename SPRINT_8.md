# Sprint 8 — ParentOS AI Intelligence Engine

Serbest Türkçe notları inceleyen veli, cihazdaki sonucu koruyarak ikinci bir yorum alabilmeli. Başarı ölçütleri onaysız aktarım ve onaysız kayıt sayısının sıfır olması, belirsiz yılın uydurulmaması ve mükerrer işlerin reddedilmesidir. Gerçek cihaz gecikmesi ve farklı okul belgelerinde doğruluk henüz ölçülmedi.

## Mobil deneme

Hesapsız mobil denemede cihazdaki analizden sonra Gemini seçilebilir. Yalnızca onaylanan örnek metin demo-notice üzerinden gönderilir. Tüm denemeler İstanbul saatine göre günde 20 model isteğini paylaşır. Başarısız model çağrıları da sayılır. Plan oturum belleğindedir. Deneme için önce demo_quota migration dosyasını uygulayın, sonra demo-notice işlevini yükleyin. Veli akışı analyze-notice kullanmaya devam eder.

## Kullanım

E-postası doğrulanmış veli hesabında Smart Inbox üzerinden metni incele. Sonuçta Gemini ile yeniden incele seçeneğini kullan. Gönderilecek metinde kişi, okul, adres, hesap ve diğer özel bilgileri kontrol ederek sil. Maskeleme yalnızca bir önlemdir, tam anonimlik sağlamaz. Göndermeyi onayla. Sonuçları düzenle ve plana yazılacakları ayrıca onayla. Yeni analiz başarılı olursa önceki taslak düzenlemeleri değişir. Hata halinde yerel taslak korunur.

Bu sürüm yalnızca metni gönderir. Desteklenen dosyalarda önce cihazda OCR yapılır. Orijinal dosya, öğrenci profili ve aile planı Gemini isteğine eklenmez. Metindeki diğer kişisel bilgiler elle temizlenmelidir. Hesapsız web demosu yereldir. Kullanılacak Google projesinin ücretlendirme ve veri işleme koşullarını doğrulayana kadar sentetik metinle test et.

## İşletim

Supabase analyze-notice işlevi GEMINI_API_KEY veya gemini sifre adlı sunucu sırrını kullanır. Anahtarlar uygulamaya dahil edilmez. Gemini 3.5 Flash yanıtı şema ve tarih tutarlılığı açısından denetlenir. Sunucu örneği başına hesap başına dakikada beş çağrı sınırı genel maliyet sınırı sağlamaz. Üretim ölçeği için merkezi kota, sağlayıcı limiti ve bağımsız gizlilik kontrolü gerekir.

## Doğrulama

Kökte npm test ve npm run typecheck çalıştır. tools/preview dizininde npm ci ve node --test reader.test.cjs kullan. supabase/functions/analyze-notice içinde deno check index.ts çalıştır. Otomatik model testleri dış çağrıları taklit eder. Cihaz kabul testinde örnek turnuva notuyla ayrı etkinlik, bütçe ve çanta kartlarını kontrol et. Negatif örnekte “para lazım değil” ödeme üretmemeli. İptal ve ertelemede eski tarih yeni iş olmamalı.

### Canlı servis kontrolü

Sentetik 21 Aralık 2026 robotik turnuvası notuyla geçici işlevde gerçek Gemini çağrısı yapıldı. İlk sonuç şemadan geçmedi. Boş opsiyonel alanların normalizasyonundan sonra model bütçeyi atladı. Talimat güncellendikten sonraki denemede etkinlik, 20.000 TL bütçe hatırlatması ve çanta hazırlığı alındı. Geçici işlev silindi. Tek örnek genel doğruluk ölçümü değildir. Bu kontrol, mobil oturum ve kayıt akışını kapsamaz.
