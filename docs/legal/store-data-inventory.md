# Planimo • Mağaza veri envanteri

Yayıncı/veri sorumlusu Murat Engin.
Destek ve gizlilik iletişimi lunaacademy2026@gmail.com.

Bu dosya mağaza formlarını doldurmak için koddan çıkarılmış taslaktır.
Mağaza konsoluna gönderilmiş bir beyan değildir. Sağlayıcı hesapları ve production ayarlarıyla eşleştirilmelidir.

| Veri | Kaynak ve amaç | Cihaz dışına aktarım | Paylaşım ve silme |
|---|---|---|---|
| E-posta, hesap kimliği | Giriş ve aile üyeliği | Supabase Auth | Hesap silmede kaldırılır |
| Öğrenci takma adı, sınıf | Aile planı | Supabase | Yetkili aile üyeleri görür. Son ebeveyn silinince kaldırılır |
| Takvim, görev, ödeme notları | Kullanıcının eklediği içerik | Supabase | Diğer aktif aile üyeleri varsa ortak plan korunur |
| Gelişim gözlemleri | Kişisel veli notu | Supabase | Yazara özel. Hesap silmede kaldırılır |
| Duyuru ve rehber metni | Tarih ve hazırlık çıkarma | İzinle Supabase üzerinden Google Gemini | Maskelenmiş metin de kişisel veri içerebilir |
| Yarışma adı, sezon, etkinlik | Otomatik kaynak araştırması | Google Gemini/Search | Yarışma takibi ailede paylaşılır |
| Fotoğraf ve PDF | Cihazda OCR | Asıl dosya normal analizde sunucuya yüklenmez | Geçici kopya temizlenir. Önceden saklanan arşiv cihazdadır |
| Konum | İsteğe bağlı hava durumu | Open-Meteo'ya 0.01 derece hassasiyetinde koordinat | Cihaz tercihi silinebilir. Platformların precise/coarse tanımı ayrı kontrol edilmeli |
| Bildirim cihaz belirteci | Sunucu push'u açılırsa teslimat | Supabase, Expo, Apple/Google | Sunucu push'u mevcut config'te kapalı |
| Teknik hata ve erişim kayıtları | Güvenlik ve hizmet işleyişi | Supabase, Google ve web barındırma sağlayıcısı | Süreler sağlayıcı/plan ayarlarından doğrulanmalı |
| Yerel okul programı ve arşiv | Cihazda saklama | Otomatik bulut yedeği yok | Uygulama içinden hesap silmede cihaz kopyası temizlenir |

## Apple App Privacy taslağı

Contact Info / Email Address ve Identifiers / User ID hesapla ilişkilidir.
User Content altında duyuru, takvim ve diğer kullanıcı içeriği değerlendirilmelidir.
Konumun Open-Meteo ile paylaşımı işaretlenmeli, hassasiyet gerçek build ile eşleştirilmelidir.
Teşhis verileri ve hizmet sağlayıcı SDK davranışları production yapılandırmasına göre tamamlanmalıdır.
Kodda reklam ağı veya kullanıcıları reklam için takip eden bir SDK görülmedi. SDK bağımlılık incelemesi yapılmadan kesin takip beyanı gönderilmemeli.

## Google Data safety taslağı

Kişisel bilgiler, kullanıcı kimlikleri ve diğer kullanıcı içerikleri yukarıdaki veri akışlarıyla eşleştirilmeli.
Toplama, paylaşım ve hizmet sağlayıcı istisnaları Google'ın tanımlarıyla ayrı değerlendirilmelidir.
Konum aktarımı isteğe bağlıdır. Metin analizi için açık izin alınır.
Hesap silme uygulama içinde ve halka açık web sayfasından başlatılabilir olmalıdır.
Yerel kayıt kaldırma/dismiss işlemi kalıcı hesap silmeyle karıştırılmamalıdır.

## Yayımlanmadan önce

- Yayımlanan sayfalar:
  - Gizlilik https://ntorkbwhqizxmptdknib.supabase.co/functions/v1/public-info/privacy/
  - Destek https://ntorkbwhqizxmptdknib.supabase.co/functions/v1/public-info/support/
  - Hesap silme https://ntorkbwhqizxmptdknib.supabase.co/functions/v1/public-info/delete-account/
- Bunlar sade metin olarak herkese açık sunulur. HTML sayfa taslakları tools/public-site/dist altındadır.
- Silme migration'ı ve delete-account Edge Function canlıya alındı. Silme işlemi test edilmedi.
- EXPO_PUBLIC_LEGAL_URL yayımlanan kök URL olarak ayarlanmalı.
- Supabase/Google saklama, yedek ve hizmet bölgeleri gerçek hesap ayarlarından doğrulanmalı.
- Silme ve sağlayıcıya veri aktarımı gerçek cihazda doğrulanmadı. Kullanıcı test istemediği için test yapılmadı.
