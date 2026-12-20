# Sprint 25 • Akıllı bildirimler V2

Supabase Cron beş dakikada bir aile üyeliğini, görev atamasını ve bekleyen kayıtları kontrol eder.
Saatler Europe/Istanbul içindir. 21.00–08.00 arasında sunucu gönderimi yapılmaz.

- 08.00 tarihli işler, toplantı ve etkinliklerde varsa başlangıçtan bir saat önce.
- 19.00 yarının kayıtları tek hazırlık özetinde birleştirilir.
- 18.00 tamamlanmamış ödeme, izin, ödev ve projeler tekrar hatırlatılır.
- Tekrarlı gönderim, cihaz ve kayıt/tarih anahtarıyla önlenir.
- Tamamlanan kayıt yeni sunucu hatırlatması üretmez. Daha önce telefona teslim edilen bildirim uzaktan geri alınmaz.
- Bildirim aksiyonları Tamamla ve 1 saat ertele. Erişim işlem anında yeniden kontrol edilir.
- Erteleme cihazda planlanır. Diğer cihazdaki tamamlanma ertelemeye ancak uygulama planı yenileyince yansır.
- Yerel ve sunucu yaklaşan bildirimleri çift gönderilmez. İsteğe bağlı sabah özeti ayrıca açıksa ayrı gönderilir.
- Cihaz kaydı 90 gün sonra yenilenmelidir.

## Kurulumda kalan bağımlılıklar

Expo projesi fc3300bf-f532-4773-ab60-aeab7d8d8c0c olarak bağlandı.
Expo panelinde APNs ve FCM kimlikleri bulunmuyor.
iOS için ücretli Apple Developer hesabıyla Push Notifications yetkisi ve APNs anahtarı,
Android için FCM v1 kimliği tanımlanmalı. Anahtarlar depoya konulmamalı.
Yeni native build kurulduktan sonra çan üzerinden Bildirimleri aç seçilmeli.

Gönderim kaydı Expo teslim makbuzu değildir. Bu sürümde teslim makbuzu takibi ve otomatik yeniden deneme bulunmuyor.
Test ve test bildirimi çalıştırılmadı.

## Native uygulama kimlikleri

iOS gerçek Xcode bundle ID com.lunaacademy.planimo. Expo config aynı kimliğe düzeltildi.
Android applicationId com.lunaacademy.planimo.
Apple paneli giriş istiyor. Firebase hesabında proje yok, Planimo proje oluşturma formu hazır.
Firebase şartlarını hesap sahibi kabul etmeli. APNs anahtarı ve FCM servis hesabı hesap sahibi tarafından Expo Credentials içine güvenli biçimde yüklenmeli.
