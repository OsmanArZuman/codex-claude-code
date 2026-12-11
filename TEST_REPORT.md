# Agent Academy test raporu

## 3.1.0 · 11 Aralık 2026

| Kontrol | Sonuç | Kapsam |
|---|---|---|
| Üretim derlemesi | Geçti | TypeScript, Vite, çevrimdışı paket ve yeni görsel varlıklar. |
| `npm test` | 44/44 | Academy, API ve erişim sınırları. Türkçe gönderi araması, kapatma talebinin yeniden başlatma sonrasında yöneticiye görünmesi ve HTTPS denetim komutu. |
| `npm run test:browser` | 9/9 | Academy ilerleme, 20 soruluk test, yedekleme, çevrimdışı ders ve video. İki hesapla topluluk, mesaj ve klan akışları. Kapatma bildirimi ve yeni oturumda temizlenmesi. |
| Klavye ve çevrimdışı varlıklar | Geçti | 360 pikselde menü açma, Escape, anında yeniden açma ve hedef sayfa odağı. 768’den 1024 piksele geçince menü kapanıyor. Seviye cevabı odağını, çevrimdışı ana panel çizimini ve yazı tipini koruyor. |
| Görsel denetim | Geçti | On ekran 360, 390, 768, 1024 ve 1440 pikselde incelendi. Yatay taşma görülmedi. 1440 piksel açık ve 390 piksel koyu tema ekran görüntüleri önceki sürümle karşılaştırıldı. |
| Erişilebilirlik | Temel otomatik kontroller geçti | On ekranda iki tema için axe WCAG A/AA. Chromium’da azaltılmış hareket tercihi ve gerçek klavye kontrolleri doğrulandı. |
| Gerçek web güncellemesi | Geçti | 3.0.0’dan 3.1.0’a aynı kökende Service Worker geçişi. Not ve yerleştirme taslağı çevrimdışı yeniden açılışta korundu. |
| HTTPS yayın denetimi | Yerel TLS ve vekil üzerinden geçti | Güvenilmeyen sertifika reddedildi. Yerel test sertifikası güven zincirine eklendiğinde HSTS, uygulama, kayıt modu ve anonim kullanıcı sınırları doğrulandı. Canlı alan adı doğrulanmadı. |
| Bağımlılık denetimi | 0 bildirim | `npm audit` sonucu. |

İlk kontrolde mobil menü kapanınca odağın yanlış öğeye dönmesi ve seviye sorusu kaydedilirken odağın kaybolması görüldü. İki durum düzeltildi ve tarayıcı regresyon testine alındı. Gerçek ekran okuyucu ve fiziksel cihaz sonuçları bekliyor.

## 3.0.0 · 9 Aralık 2026

| Kontrol | Sonuç | Kapsam |
|---|---|---|
| `npm run build` | Geçti | TypeScript, Vite, üretim PWA paketi. |
| `npm test` | 40/40 | Academy içeriği ve yerleştirme, IndexedDB yedeğinin şemaları, API oturumları, roller, ters vekil, sosyal işlemler, özel mesaj yetkileri, klan kısıtları, şikâyetler, kuyruk sayfaları ve parola değişikliği. |
| `npm run test:browser` | 7/7 | Chromium’da 19 ders, 20 soruluk yerleştirme, IndexedDB not ve JSON yedeği, çevrimdışı quiz ve video, kayıt, takip, yorum, özel mesaj, bildirim ve klan onayı. API yanıtı çevrimdışı önbelleğe girmedi. |
| Gerçek web güncellemesi | Geçti | 2.2.0 APK dosyasının gerçek web paketiyle başlandı. Aynı kökende 3.0.0 Service Worker’a geçilip çevrimdışı yenileme yapıldı. Yerel not ve yerleştirme taslağı kaldı. Farklı sürüme ait HTML onarım sırasında reddedildi. |
| HTTPS ve oturum | Yerel deneme geçti | Geçici TLS sertifikası ve ters vekil, davetli kayıt ve HTTPS oturum çerezi ile denendi. Sahte veya çoklu IP başlıklarına karşı API testleri geçti. |
| SQLite yedeği | Yerel prova geçti | Yazılabilir veritabanından çevrimiçi kopya alındı. Ayrı, salt okunur kopyada `integrity_check`, örnek kayıt ve dosya izinleri doğrulandı. |
| Mobil web ve erişilebilirlik | Temel otomatik kontroller geçti | Sekiz sosyal ekran 1440 piksel açık tema ve 360 piksel koyu temada axe WCAG A/AA kontrolünden geçti. Ek olarak iki bağımsız hesapla klan üyeliği, kısıt kaldırma ve mesaj ekranları denendi. |
| `npm audit --json` | 0 bildirim | Üretim ve geliştirme bağımlılıkları. |
| Canlı yayın ve mağazalar | Açık | Gerçek alan adı, barındırma, üretim yükü, iOS/Android fiziksel cihazı ve mağaza onayı bu sürüm için doğrulanmadı. |

İlk kontrolde eksik klan ve mesaj stilleri derlemeyi durdurdu. Stiller eklendi. İlk tarayıcı senaryosu kayıt düğmesini yanlış adla arıyordu. Ekranda görünen “Kaydol” adıyla düzeltildi. Profil bağlantıları gerçek kullanıcı adına geçirildi ve özel klan rozetlerinin görünürlüğü üyelik kurallarıyla eşlendi.

## 2.2.0

**3 Aralık 2026** · Node.js 24, Vite üretim derlemesi ve Chromium

| Kontrol | Sonuç | Kapsam |
|---|---|---|
| `npm run build` | Geçti | TypeScript ve Vite. Service Worker ve tüm ders/materyal dosyaları üretildi. |
| `npm test` | 14/14 | Dört seviye, 19 ders, sınav dağılımı ve eşikleri, uygulama kanıtı, geçiş, yedek, geçmiş ve not etiketleri. |
| `ACADEMY_CHROMIUM_PATH=/usr/bin/chromium npm run test:browser` | 5/5 | Katalog ve ders rotaları, çevrimdışı üst seviye quiz/görev, 20/20 sonucunda iki yerleştirme kanıtı, mobil etiketleme ve CRUD, gerçek JSON taşıma, geçersiz dosya reddi. MP4 oynatma, altyazı, döküm ve çevrimdışı 206 bayt yanıtı. |
| Gerçek web güncellemesi | Geçti | Önceki 2.1.0 APK’sının web paketi ile 2.2.0 aynı web kökeninde sırayla sunuldu. Not ve yerleştirme taslağı, güncelleme ve çevrimdışı yenilemeden sonra duruyordu. Onarım sırasında farklı içerikteki HTML reddedildi. Eşleşen sürüm yeniden çevrimdışı açıldı. |
| Mobil ve erişilebilirlik | Temel otomatik kontroller geçti | 12 ekran 1440 piksel açık tema ve 360 piksel koyu temada axe WCAG A/AA taramasından geçti. Sayfa yatay taşması görülmedi. Tarayıcı testinde mobil klavye menüsü dahil. |
| Yerel veri ve bağımlılık güvenliği | Temel kontroller geçti | Geçersiz JSON mevcut kaydı korudu. Yavaş okunan önceki dosya seçimi güncel yedeğin önüne geçmedi. Not içindeki işaretleme metin olarak kaldı. Üretim ve geliştirme ağacı için npm denetimi son çalıştırmada 0 bildirim döndürdü. |
| Android derlemesi | Geçti | `:app:assembleDebug`, `:app:bundleRelease` ve beraber çalışan `lintVitalRelease`. 2.2.0 APK imzası doğrulandı ve 2.1.0 test imzasıyla eşleşti. APK ve AAB web varlıkları, 2.2.0 üretim çıktısıyla birebir karşılaştırıldı. |
| iOS | Paket eşitleme geçti | Capacitor web dosyalarını Xcode projesine eşitledi. Xcode derlemesi, imzalama ve cihaz testi çalıştırılmadı. |

İlk geliştirme denetiminde Capacitor CLI’nin geçişli `tar` sürümü için yüksek önem dereceli bildirim görüldü. Hedefli sürüm güncellemesi sonrası başarısız kontrol yeniden çalıştırıldı. Otomatik erişilebilirlik denetimi, gerçek bir ekran okuyucu ve cihaz testinin yerini tutmaz.

Standart kurulumda test tarayıcısı için `npx playwright install chromium` kullanılabilir. Kurulu Chromium ile `ACADEMY_CHROMIUM_PATH` tanımlanabilir. Android/iOS fiziksel denemesi ve mağaza kabulü [açık işler](KNOWN_ISSUES.md) kapsamındadır.
