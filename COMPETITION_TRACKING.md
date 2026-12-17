# Yarışma takibi

Takvim veya Üyeler bölümündeki Yarışmalar düğmesinden açılır.
Fırsat Radarı içindeki Katıldığımız yarışmalar düğmesi de aynı listeye gider.

- Öğrenci, takım, sezon ve etkinlik kategorisi.
- Dosya, kamera, galeri veya metinden Gemini rehber analizi.
- Başvuru, yarışma, sonuç, hazırlık ve kurallar ayrı kayıtlar olarak düzenlenir.
- Bilinmeyen tarihler boş kalır. Veli düzeltip onaylar.
- Seçilen tarihli kayıtlar aile takvimine eklenir. Eklenen satırlar tekrar seçilemez.
- Takvimdeki kayıtlar takvimden düzenlenir. Takipteki hazırlık işareti takvim durumunu değiştirmez.
- Sonuç için resmî sayfa bağlantısı, bekleniyor/açıklandı durumu ve not.
- Sonuç sayfası otomatik taranmaz, bağlantı adresi rehber yerine kendiliğinden okunmaz.
- Yarışma verisi aile üyelerine açık RLS ile Supabase'te saklanır.
- Eşzamanlı düzenleme revision üzerinden korunur.
- Takip verisi ve takvime ekleme iki ayrı kayıttır. Takvim eklenip takip işaretlemesi kaydedilemezse aynı başlık ve tarihin tekrar eklenmesi mevcut takvim kurallarıyla engellenir.

Migration ve analyze-notice/demo-notice işlevleri yayımlandı.
Test, build ve test bildirimi çalıştırılmadı.

## Otomatik kaynak takibi

Yarışma adı, sezon ve etkinlik girildikten sonra Kaydet ve takip et seçilir.
URL girilmesi gerekmez. competition-watch, Google Search grounding ile kaynak arar.
Yalnız FIRST, TÜBİTAK, TEKNOFEST, Fikret Yüksel Vakfı, Bilim Kahramanları ve FIRST LEGO League alanları kabul edilir.
Modelin yazdığı URL tek başına yeterli değildir. Arama kaynaklarında doğrulanmış bir bağlantı olmalıdır.
Belirsiz eşleşmede otomatik takip açılmaz. Bulunan tarih ve hazırlıklar kullanıcı incelemesine sunulur.
Sonuç açıklanma durumu kullanıcı onayıyla değişir.

Sunucu kaynakları en sık 12 saatte bir kontrol eder. Saatte iki, tüm proje genelinde günde en fazla 24 otomatik kontrol.
Elle kaynak yenileme aynı takip için 15 dakikayla sınırlıdır.
Bu aramalar Gemini ve Google Search kotası tüketir.
Kaynak eşleştirme çağrısı ve zamanlanmış kontroller test amacıyla çalıştırılmadı.
