# Hesap silme uygulaması

Uygulama girişi Ayarlar → Hesabımı sil.
Son 10 dakika içinde yeniden doğrulanan oturum ve açık DELETE_MY_ACCOUNT onayı gerekir.
E-posta koduyla doğrulama ekranı ve son bir geri alınamaz işlem onayı vardır.
delete-account yalnız JWT ile doğrulanan kullanıcının kendi hesabını Auth Admin API ile siler.

auth.users BEFORE DELETE trigger'ı aynı transaction içinde:
- Davet referanslarını ve bildirim gönderim eşleştirmelerini kaldırır.
- Ayrılan ebeveyne atanmış görevleri atanmamış yapar.
- Başka aktif veli varsa aileyi korur, gerekirse yönetici atar.
- Son aktif veli ise aileyi ve ona bağlı öğrencileri, planı, yarışmaları siler.
- Kişisel gözlemler, profil, oturumlar ve cihaz kaydı FK cascade ile kaldırılır.

Ailede korunan ortak içerikler ve diğer cihazların yerel dosyaları açıkça anlatılır.
Bu cihazdaki şifreli arşiv ve anahtarlar, okul programı, bildirimler ve konum tercihi temizlenir.
Yerel temizlik başarısızsa sunucu silmesinin geri alındığı iddia edilmez, kullanıcıya bilgi verilir.

Web /delete-account sayfası uygulama gerektirmeden destek adresine e-posta talebi başlatır.
Destek operatörü hesap sahipliğini doğrulamadan silme yapmamalı. Kullanıcıdan şifre veya OTP'yi mesajla istememeli.
Gerçek kullanıcı silme, e-posta testi veya silme testi çalıştırılmadı.

## Canlı durum

account_deletion migration ve delete-account Edge Function yayımlandı.
public-info Edge Function gizlilik, destek ve uygulama dışından silme talebi bilgilerini herkesin erişebildiği sade metin olarak sunar.
Silme isteği gerçek bir hesapla çalıştırılmadı. Bunlar deployment sonuçlarıdır, uçtan uca test sonucu değildir.
