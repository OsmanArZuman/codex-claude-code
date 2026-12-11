# Agent Academy geliştirme durumu

**3.1.0 · 11 Aralık 2026 · UX/UI yeniden tasarımı**

9 Aralık’taki kesintiden kalan arayüz değişiklikleri `agent-academy-v3` dalında, `ddbc1c5` üzerine devam ettirildi. On ekranın önceki ve sonraki sürümü tarayıcıda karşılaştırıldı. [Tasarım ve ekran denetimi](docs/ux-ui.md)

| Alan | Sonuç | Başlıca dosyalar |
|---|---|---|
| Ana panel ve Academy | Sıradaki adım, dört seviyeli rota, dar okuma alanı, görev grupları ve düzenlenen ayarlar. Yeni çizim ve Türkçe yazı tipleri çevrimdışı pakette. | `src/Dashboard.tsx`, `src/LearningPath.tsx`, `src/academy-content.css`, `public/identity/` |
| Community ve Clans | Teknik sorular, gönderi arama, profil, iki bölmeli sohbet ve klan görevleri ortak görsel düzende. | `src/community/`, `server/social.mjs` |
| Mobil gezinme | Sabit menü, açılır bölümler, kapanış ve sayfa değişiminde klavye odağı. Seviye sorusu kaydedilirken odağın korunması. | `src/main.tsx`, `src/styles.css`, `tests/browser/academy.test.ts` |
| Kalite | Beş genişlik, açık/koyu tema, azaltılmış hareket, çevrimdışı materyaller ve mevcut temel akışlar doğrulandı. | [Test raporu](TEST_REPORT.md) |
| Yayın hazırlığı | Hesap kapatma bildirimi ve yönetici kuyruğu, yerel TLS arkasından otomatik yayın denetimi. | `src/community/CommunityArea.tsx`, `scripts/check-pilot.mjs`, [Dağıtım](DEPLOYMENT.md) |

Oyunlaştırma fikirleri [FUTURE_IDEAS.md](FUTURE_IDEAS.md) dosyasında bekliyor.

Genel beta için canlı HTTPS, kalıcı ve ücretsiz depolama, destek kanalı ve hesaba ait verilerin silinmesini sonuçlandıracak süreç açık. [Açık işler](KNOWN_ISSUES.md)

## 3.0.0

**3.0.0 · 9 Aralık 2026 · Yerel web sürümü**

| Sistem | Uygulanan ve yerelde doğrulanan işlevler | Durum |
|---|---|---|
| Academy | Dört seviye, 19 Türkçe ders, 20 soruluk yerleştirme, 107 ders sorusu, laboratuvar, notlar, materyaller, JSON yedek ve PWA. Topluluk hesabı Academy için isteğe bağlı. | Çevrimdışı web testleri geçti. |
| Community | Davetli kayıt ve parola değişimi, profiller, takip ve engel, akış, sekiz gönderi türü, kaydetme ve tepki, gönderi ve yorum düzenleme, teknik soru-cevap, çift izinli özel mesaj, bildirim ve öğrenme özeti. | İki hesapla tarayıcı ve API akışları doğrulandı. |
| Clans | Açık, başvurulu ve davetli üyelik, role bağlı yönetim, kurucu devri, duyuru ve gönderiler, ortak hedef, görevler, proje bağlantısı, katılım kısıtı. | Rol ve üyeliğe bağlı erişim doğrulandı. |
| Moderasyon ve gizlilik | Profil, içerik, özel mesaj ve klan şikâyetleri, yetkili kuyruk, içerik gizleme, hesap askısı, kullanıcı kapatma talebi, parola değişince oturum iptali. | Silme taleplerini sonuçlandıracak süreç ve gerçek yayın denetimi açık. |

**Git geçmişi.** İncelenen `origin/main`, `ee451d0` başlangıç commit’indeydi. GitHub’daki `agent-academy-windows-x64` dalı `3cf0425` ile V2 Windows ZIP’ini içeriyor. Depoda açık PR görülmedi. Yerelde önceki Academy kaynaklarıyla tamamlanmamış V3 entegrasyonu bulundu. Aynı çalışma alanındaki K.PIK araştırması Academy kaynak kaydına dahil edilmedi.

**Sürüm kararı.** Web uygulaması ve API, Node.js 24 ve SQLite ile tek süreçte sunuluyor. Mesajlar ve bildirimler sayfa açıkken aralıklı güncelleniyor. Sosyal veriler sunucuya, Academy’nin kişisel kayıtları cihazdaki IndexedDB’ye yazılıyor. Bu sürüm yerel test için uygun. Genel yayın ve mağaza aşaması [dağıtım](DEPLOYMENT.md), [güvenlik](SECURITY_CHECKLIST.md) ve [açık işler](KNOWN_ISSUES.md) dosyalarındaki kontrolleri gerektiriyor.

**Devam noktası.** Ücretsiz, kalıcı diskli bir özel test ortamını doğrula. Üretim yedek ve geri yükleme provasından önce hesap silme talebini sonuçlandırma ve destek sürecini tamamla. Ardından mobil uygulamanın HTTPS topluluk oturumunu fiziksel Android ve iOS cihazlarında doğrula.

## Önceki sürüm

**2.2.0 · 3 Aralık 2026**

Dört seviyeli web sürümü çalışma alanında çalışıyor. Özel Android test paketi doğrulandı. Mağaza ve fiziksel cihaz kabulü açık.

| Aşama | Sonuç | Önemli dosyalar | Kontrol |
|---|---|---|---|
| Mevcut proje incelemesi | Başlangıç içeriği, 20 soru, IndexedDB, PWA ve mobil kabuk korundu. Ayrı `Agent-Academy-Faz-1.md` bulunmadı. | `docs/agent-academy-prd-v2.md`, `docs/mobile-release.md` | Depo, ekli talimat, bulunan PRD, kaynak ve testler incelendi. |
| Müfredat ve ölçme | 19 ders, 107 açıklamalı ders sorusu, 19 ders görevi ve 5 seviye bitirme vakası. İleri yerleştirme için iki mevcut vaka korunuyor. | `src/content.ts`, `src/level2.ts`, `src/level3.ts`, `src/level4.ts`, `src/placement.ts`, `src/learning.ts` | Dört seviyeye doğrudan erişim, puan eşikleri, bitirme kanıtı ve 20 soru akışı geçti. |
| Öğrenci deneyimi | Seviye önerisi, sıradaki ders, beceri tekrarı, geçmiş, etiketli ve filtrelenebilir defter, karşılaştırma vakası. | `src/Dashboard.tsx`, `src/LearningPath.tsx`, `src/Notebook.tsx`, `src/Comparison.tsx`, `src/storage.ts` | Çevrimdışı quiz, görev, not, JSON ve eski kayıt geçişi geçti. |
| Materyaller ve çevrimdışı | Dört özgün Türkçe video, altyazı ve döküm; PDF korunuyor. PWA, önbellekteki MP4 için aralık isteğini karşılıyor. | `src/Materials.tsx`, `public/materials/`, `scripts/service-worker.js` | Çevrimdışı oynatma, WebVTT, döküm ve kısmi bayt isteği doğrulandı. |
| Kalite ve paketleme | Üretim derlemesi, testler, iki ekran genişliği, bağımlılık taraması, Android paketleri ve iOS kaynak eşitlemesi. | `tests/`, `package.json`, `package-lock.json`, `android/`, `ios/` | [Test raporu](TEST_REPORT.md) ve [açık işler](KNOWN_ISSUES.md). |

**Karar kaydı.** Sekiz soru daha kısa olurdu. Altı konunun her birinde farklı zorluklardan yeterli örnek göstermek için mevcut 20 sorulu sınav korundu. Derslerin ve değerlendirmelerin ayrı kaydı, bir quiz sonucundan geriye dönük olarak tamamlanmış seviye üretmeyi önler. Seviye 3 için iki bitirme vakası, diğer seviyeler için birer vaka gerekir.

**Başarısız kontroller ve düzeltmeler.** İlk entegrasyonda seviye kimliği genel sayı olarak çıkarıldığı için TypeScript derlemesi durdu. Dört kimliği temsil eden türü ortaklaştırınca derleme geçti. Tarayıcı testinde IndexedDB kaydının arayüze yansıması beklendi ve önceki quiz sonucundan yeniden deneme adımı eklendi. Geliştirme aracının geçişli `tar` bağımlılığındaki yüksek önem dereceli bildirim, yalnızca ilgili paketi güncelleyerek giderildi. Son tarama geçti. Bağımsız kod incelemesinde eski onarımın farklı sürüm dosyasını kabul edebilmesi ve dosya seçim yarışının yanlış yedeği gösterebilmesi bulundu. Paket bütünlüğü ve son seçimi koruyan denetim eklendi. Geçmiş bağlantıları seçili denemeyi, vaka geri bildirimleri doğru ve yanlışı metinle gösteriyor.

**Devam noktası.** Güncel mobil sürümde gerçek Android/iPhone denemesi ve mağaza hazırlığı için [mobil sürüm kontrol listesine](docs/mobile-release.md) dön. Web tarafında kabul edilen geliştirme, cihaz verisini koruyarak yeniden derlenebilir. Herhangi bir mağaza gönderimi veya yayın işlemi bu oturumda yapılmadı.
