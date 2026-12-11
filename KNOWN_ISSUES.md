# Agent Academy açık işler ve sınırlamalar

## 3.1.0 · 11 Aralık 2026

| Alan | Açık iş |
|---|---|
| Genel web yayını | Pilot denetimi yerel TLS ve ters vekilde çalıştı. Canlı TLS, ücretsiz ve kalıcı disk, gerçek ortamda geri yükleme, moderasyon sorumlusu ve destek kanalı bekliyor. |
| Hesap ve veri talepleri | Kapatma tüm oturumları iptal eder, talebi yönetici kuyruğuna alır ve kullanıcıya bildirim gösterir. Kalıcı silme, yedek saklama süreleri, itiraz ve veri erişim yanıtı pilot öncesi doğrulanmalı. Unutulan parola için kurtarma kanalı bulunmuyor. |
| Klanlar | Kurucu kendi isteğiyle hesabını kapatmadan önce devretmeli. Kurucusu moderasyonla askıya alınan klan gizlenir. Durumun çözümü operatör incelemesi gerektirir. |
| Uygulama mağazaları | V3 Topluluk API’si web kökeniyle çalışıyor. Kurulu Capacitor paketinde aynı sunucuya güvenli bağlantı, mağaza hesabı, fiziksel Android/iOS testleri ve mağaza kabulü açık. |
| Mesaj ve medya | Özel mesajlar ve bildirimler sayfa açıkken periyodik güncellenir. Dosya yükleme, grup mesajı, anlık bildirim ve barındırılan görsel hizmeti sonraki kapsamda. |
| Ölçek ve erişilebilirlik | Tek süreçli SQLite pilot mimarisi. Üretim yükü, cihaz ekran okuyucusu ve farklı tarayıcı motorlarıyla sosyal ekranlar ayrıca denenmeli. |

## Academy ve önceki mobil sürüm

| Alan | Mevcut durum |
|---|---|
| Android ve iPhone cihaz kabulü | Güncel APK, imza ve içerik doğrulandı. Uçak modu, ekran okuyucu, paylaşım ve uygulama içi güncelleme fiziksel cihazda henüz denenmedi. iOS derleme/imza için macOS ve Xcode gerekli. |
| Mağazalara gönderim | Android AAB yerel derleme çıktısı. Üretim imzası, mağaza hesabı uygunluğu, güncel gereksinimler, gizlilik ve destek URL’leri ile ekran görüntüleri ayrıca doğrulanmalı. |
| Gerçek ajan görevleri | Yerel vakalar çevrimdışı. Gerçek Codex ve Claude Code çalıştırmaları ilgili web hesabı ve internet gerektirir. Çalışan aracın çıktısı uygulama içinde otomatik doğrulanmaz. |
| Belge bağlantıları | Erişilebilen resmî proje ve belge kaynakları tarihli. Bu ortamdan kontrol edilemeyen kaynaklar ekranda işaretli. |
| Video kapsamı | Her seviye için yaklaşık 40 saniyelik sessiz Türkçe örnek, altyazı ve metin dökümü. Sesli ders koleksiyonu bulunmuyor. |
| Eski sürüme dönüş | 2.2.0, şema 1 ve 2 yedeklerini okuyabilir. Yeni şema 3 yedeği önceki uygulamalara geri yüklenemez. |
| Tarayıcı depolaması | İlerleme cihaza ve profile bağlı. Tarayıcı veya işletim sistemi veriyi kaldırırsa geri dönüş için JSON yedeği gerekir. İlk PWA hazırlığı siteden çevrimiçi dosya indirmeyi gerektirir. |

Web kabul akışlarında açık kritik hata görülmedi. Fiziksel cihaz davranışı ve mağaza uygunluğu [mobil sürüm rehberindeki](docs/mobile-release.md) ayrı kabul çalışmalarıdır.
