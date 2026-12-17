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
