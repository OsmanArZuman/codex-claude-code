# Agent Academy 3.1 arayüzü

## Uygulamadan önceki ekran denetimi

3.0 web sürümünün on ekranı Chromium’da 1440 piksel açık ve 390 piksel koyu temada incelendi. Mesaj ve klan ekranları, ayrı bir yerel test veritabanında iki örnek hesapla açıldı.

| Ekran | Gözlem | Uygulanan değişiklik |
|---|---|---|
| Ana panel | Karşılama, afiş, seviye şeridi, veriler ve öneriler aynı ilerlemeyi farklı kartlarda yineliyordu. | Başlangıç ve kaldığı yerden devam eylemi üstte. Dört seviye tek rotada. Geçmiş ve tekrar önerileri kayıt oluştuğunda görünüyor. |
| Eğitim kütüphanesi | Dört büyük kart mobilde ders listesini aşağı itiyordu. | Kısa bir rota, seviyeye ait ayrıntılar ve tek bir ders kategorisi filtresi. |
| Ders | İçerik geniş alana yayılıyor, bölüm düğmeleri ve metin birbirine benziyordu. | Okuma satırı daraltıldı. Aktif bölüm, hedefler, kod örnekleri ve tamamlama durumu ayırt ediliyor. |
| Seviye belirleme | Başlangıç ve sonuç ekranları düz kutular halinde açılıyordu. | Soru ilerlemesi ve yanıt durumu görünür. Sonuçta doğru ve tekrar gereken cevaplar metinle belirtiliyor. |
| Laboratuvar | 24 ayrı kartın içinde her görev aynı ağırlıktaydı. | Görevler seviye başlıkları altında sıralı. Bitirme ve ders görevleri metin ve ikonla ayrılıyor. |
| Topluluk | İki yoğun düğme sırası ve gönderi metni benzer ağırlıktaydı. | Başlık ve gönderi eylemi önde. Teknik soru ayrı işaretli. Türkçe başlık ve içerik araması kategoriyle birlikte çalışıyor. |
| Profil | Takipleşme, mesaj ve güvenlik eylemleri aynı düzeydeydi. | Takip ve mesaj görünür. Engelleme ve şikâyete profil güvenlik menüsünden erişiliyor. |
| Mesajlaşma | Mobilde liste ilişkisi ve sohbet bileşenleri silik kalıyordu. | Masaüstünde sohbet listesi ve açık konuşma yan yana. Mobilde sohbet ve geri dönüş öne çıkıyor. |
| Klan | Katılım, hedef, gönderiler, görevler ve yetki işlemleri uzun bir düzende sıralanıyordu. | Klan kimliği ve katılım başta. Üye ve görev bilgileri birlikte. Yönetim işlemleri yetki dahilinde açılıyor. |
| Ayarlar | Kısa kontroller ile veri işlemleri aynı uzun kart dizisindeydi. | Görünüm ve çevrimdışı durum birlikte. Yedekleme ile silme işlemleri ayrı kümelerde. |

## Uygulanan tasarım sistemi

- **Renk:** Açık zeminde `#f7f5ee`, yüzeyde `#fffdfa`, metinde `#18263f`. Koyu temada `#141c29` zemin ve `#1c2738` yüzey. Kobalt ana eylemi, yeşil başarıyı, amber uyarıyı ve gül rengi hatayı gösterir. Seviyeler kobalt, yeşil, toprak ve erik renklerini numara ve adla birlikte kullanır.
- **Tipografi:** Başlıklarda Bricolage Grotesque, gövde ve kontrollerde Manrope, komutlarda sistemin eş aralıklı yazı tipi. Türkçe karakterleri içeren WOFF2 alt kümeleri ve lisansları uygulamaya dahil. Gövde tabanı 15 piksel, başlıklar ekran genişliğiyle ölçeklenir.
- **Yüzeyler:** Temel aralık 4–8 piksel. İlişkili kontroller 8–16 piksel, bölümler 24–48 piksel aralıkla ayrılır. Yüzeyler ince çizgi, sade köşe ve düz renk kullanır. Lucide ikonları metin etiketlerini destekler.
- **Eylemler ve formlar:** Birincil eylemler kobalt. İkincil eylemler çizgili. Ana düğmeler en az 44 piksel yüksekliğinde. Formlar belirgin sınır, etiket, klavye odağı ve metinle geri bildirim kullanır.
- **Gezinme:** Masaüstünde konu grupları, mobilde sabit Ana panel, Öğren, Topluluk ve Diğer bölümleri. Diğer menüsü klavyeyle açılır, Escape ile kapanır ve bağlantı seçildiğinde odak hedef içeriğe geçer.
- **Hareket:** Ders tamamlama ve quiz sonucu kısa geri bildirim kullanır. Tarayıcı hareketi azaltmayı istediğinde geçişler kısalır.
- **Çevrimdışı paket:** Ana panel çizimi, yazı tipleri ve ders materyalleri sürümlü Service Worker paketinden yüklenir. Profil, gönderi, mesaj ve klan verileri oturumlu API’den gelir.

Oyunlaştırma fikirleri [FUTURE_IDEAS.md](../FUTURE_IDEAS.md) dosyasında. Test kapsamı [TEST_REPORT.md](../TEST_REPORT.md) dosyasında.
