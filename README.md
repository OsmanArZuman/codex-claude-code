# Agent Academy

Codex ve Claude Code öğrenmek için Türkçe eğitim ve geliştirici topluluğu. Academy’de dört seviye, 19 ders, 20 soruluk seviye belirleme, uygulama laboratuvarı, etiketli defter ve çevrimdışı videolar bulunur. Community’de profiller, teknik soru-cevap ve özel mesajlar, Clans’ta üyelik, takım görevleri ve proje bağlantıları bulunur.

## Geliştirme

Node.js 24 ile doğrulandı. Proje dizininde:

```sh
npm ci
npm run build
ACADEMY_REGISTRATION=open npm start
```

Yerel uygulama `http://127.0.0.1:4178` adresinde açılır. `dist/` web çıktısını ve `/api/` isteklerini Node sunar. Açık kayıt yalnızca yerel test içindir. Çevrimdışı öğrenmeyi denemek için Ayarlar ekranında paketin hazır olmasını bekle. `npm run dev` ve `npm run preview` yalnızca ön yüz içindir. Pilot yapılandırması için [kurulum rehberi](DEPLOYMENT.md).

## Test ve sürüm kayıtları

`npm test` müfredat, puanlama, yedekler ve sunucu yetkilerini doğrular. Üretim derlemesi üzerinde tarayıcı testleri için `npx playwright install chromium` ve `npm run test:browser` çalıştır. Sistemde Chromium varsa çalıştırılabilir dosya yolunu `ACADEMY_CHROMIUM_PATH` ile verebilirsin.

- [Geliştirme durumu](DEVELOPMENT_STATUS.md)
- [Sürüm değişiklikleri](CHANGELOG.md)
- [Test raporu](TEST_REPORT.md)
- [Bilinen sınırlamalar](KNOWN_ISSUES.md)
- [Güvenlik ve gizlilik kontrolleri](SECURITY_CHECKLIST.md)

## Veriler ve içerik

- `src/content.ts` ve `src/level*.ts` dört seviyenin ders kataloğunu, görevlerini, sorularını ve kaynaklarını içerir.
- `src/learning.ts` seviyenin tamamlanmasını, beceri tekrarlarını ve öğrenme geçmişini hesaplar.
- `public/materials/` özgün ders videoları, altyazı, metin dökümü ve PDF rehberini içerir.
- `src/placement.ts` seviye sorularını, uygulama ölçütlerini ve öneri kurallarını içerir.
- `src/storage.ts` puanlama ve yedek doğrulamasını, `src/database.ts` IndexedDB kaydını ve V1 geçişini içerir.
- `scripts/service-worker.js` üretim paketini cihazda hazırlar. Vite her derlemede sürüm ve dosya listesini ekler.
- `src/Dashboard.tsx` ana paneli, `src/main.tsx` diğer ekranları ve navigasyonu içerir.
- `src/community/` topluluk, klan, özel mesaj, profil ve moderasyon arayüzlerini içerir. `server/` oturumları, SQLite şemasını ve yetkilendirmeyi yönetir.
- [Ürün gereksinimleri V2](docs/agent-academy-prd-v2.md) müfredatı ve karar ölçütlerini açıklar.

Notlar ve ilerleme tarayıcı profilinde kalır. Cihazlar arasında otomatik eşitlenmez. Academy, şema 1 ve 2 yedeklerini açabilir ve şema 3 ile dışa aktarır. Tarayıcı verilerini silmeden veya cihaz değiştirmeden önce **Ayarlar ve yedekleme** ekranından JSON yedeği indir. Geri yükleme onaylandığında mevcut veriler dosyadaki verilerle değiştirilir.

Topluluk hesabı ve etkileşimleri sunucu veritabanında saklanır. İstersen profilinden tamamlanan ders sayısını ve tamamladığın en yüksek seviyeyi paylaşabilirsin. Topluluk, mesajlar ve klanlar sunucu bağlantısı gerektirir.

Harici ajan görevlerinde erişilebilir bir deneme deposu ve ilgili aracın web erişimi gerekebilir. Ders kaynaklarının doğrulama durumu uygulamada gösterilir.

## Mobil özel test

Android ve iOS projelerini güncellemek için `npm run mobile:sync` kullan. Android derleme adımları, iPhone test koşulları, cihaz kontrol listesi ve mağaza hazırlığı [mobil sürüm belgesinde](docs/mobile-release.md).
