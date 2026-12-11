# Agent Academy web kurulumu

## Yerel deneme

Node.js 24 kullan. Proje dizininden çalıştır.

```sh
npm ci
npm run build
ACADEMY_REGISTRATION=open npm start
```

`http://127.0.0.1:4178` adresinde Academy ve Topluluk açılır. `open` modu yalnızca yerel deneme içindir. Kayıt modu belirtilmezse yeni hesaplar kapalıdır. `npm run preview` yalnızca Academy’nin statik çıktısını gösterir. Tam uygulama ön yüzü ve `/api/` istekleri aynı kökenden `npm start` ile sunulur.

## Davetli pilot sunucu

Node işlemini ayrı bir sistem hesabıyla çalıştır. Bir HTTPS ters vekil sunucunun arkasında, mümkünse yalnızca `127.0.0.1` üzerinde dinlet. Vekil, dışarıdan `Host` başlığını korumalı ve `X-Real-IP` başlığını doğrudan doğruladığı istemci IP’siyle yazmalı. Gelen aynı adlı başlık vekilde değiştirilmelidir. Node portuna dış ağdan erişimi kapat. Pilot öncesi destek iletişimini, olay sorumlusunu ve veri saklama süresini belirle.

| Değişken | Değer |
|---|---|
| `ACADEMY_ORIGIN` | Sonunda `/` olmayan tam HTTPS kökeni. Uygulama web içeriğini ve API’yi bu kökenden sunar. |
| `ACADEMY_HOST` ve `PORT` | İç dinleme adresi ve portu. Varsayılan `127.0.0.1:4178`. |
| `ACADEMY_TRUSTED_PROXY` | Ters vekilin arka uca bağlandığı tek IP. Bu eşten gelen API isteklerinde `X-Real-IP` zorunludur. |
| `ACADEMY_DB` | Yalnızca uygulama hesabının okuyabildiği kalıcı diskteki SQLite dosyası. Varsayılan `.academy/community.sqlite`. |
| `ACADEMY_REGISTRATION` | `closed` veya `invite`. |
| `ACADEMY_REGISTRATION_CODE` | `invite` modu için en az 16 karakterlik rastgele ortak kod. Gizli ortam değişkeni olarak gir ve pilot kayıt bitince `closed` moduna dön. |

Vekil üzerinden `GET /api/health`, Academy, oturum çerezi ve iki bağımsız tarayıcı oturumunu doğrula. Sağlık kontrolü güvenilen vekil üzerinden geliyorsa doğrulanmış istemci IP başlığıyla gönder. Birden çok Node örneği açmadan önce veritabanı yazma ve hız sınırı mimarisini yeniden değerlendir.

Sunucu çalışınca HTTPS kökenini aşağıdaki komutla denetle. Komut hiçbir oturum çerezi veya kimlik bilgisi göndermez. TLS sertifikasını, sayfa ve Service Worker yanıtını, HSTS ve içerik güvenliği başlıklarını, kayıt modunu ve mesaj, bildirim ve moderasyon API’lerinin anonim erişimi reddettiğini kontrol eder.

```sh
node scripts/check-pilot.mjs https://egitim.example.org
```

Çalışan oturum çerezi, iki ayrı kullanıcı akışı, izole geri yükleme ve işletim izinleri için aynı ortamda kabul kontrolleri yapılır. 11 Aralık 2026’da geçici yerel sertifika ve ters vekille otomatik komut doğrulandı. Canlı alan adı ve kalıcı ücretsiz disk seçimi açık.

## Yetki ve kurtarma

İlk yönetici hesabını normal kayıt akışından oluştur. Veritabanının sahibi, sunucuya verdiği aynı `ACADEMY_DB` ile yönetici veya moderatör atayabilir. Rol değişikliği mevcut oturumları sonlandırır.

```sh
npm run manage -- role okul_yoneticisi admin
npm run manage -- role egitim_moderatoru moderator
npm run manage -- restore askidaki_kullanici
```

Son etkin yönetici düşürülemez. `restore`, yalnızca moderasyon nedeniyle askıdaki hesaplar içindir. Kullanıcı kaynaklı kapatma tüm oturumları sonlandırır ve hesap talebini yönetici kuyruğunda saklar. Kullanıcı çıkış ekranında kayda alındı bildirimini görür. Verinin kalıcı silinmesi, kimlik doğrulama ve yedek saklama süresi için operatörün onaylı iş akışı gerekir. Kurucu kendi hesabını kapatmadan önce aktif klanını devreder. Moderasyon askısı nedeniyle kurucu erişemezse klan görünürlüğünü ve itirazı yönetici inceler.

## Yedek ve güncelleme

Academy verisi tarayıcıda IndexedDB’de saklanır. Kullanıcı bu veriyi Ayarlar’dan JSON olarak dışa aktarabilir. Topluluk veritabanı için operatör yedeği ayrıca gerekir.

Çalışan SQLite sunucusundan tutarlı kopya almak için SQLite çevrimiçi yedekleme API’sini kullan. Yeni hedef dosya ve izinleri kısıtlı bir dizin seç. Aşağıdaki komut bir veritabanı kopyası üretir. Kaynak ve hedefi kendi yollarınla değiştir.

```sh
umask 077
node --input-type=module -e 'import { DatabaseSync, backup } from "node:sqlite";
const source = new DatabaseSync(process.argv[1], { readOnly: true });
try { await backup(source, process.argv[2]); } finally { source.close(); }' \
  /kalici/community.sqlite /korumali-yedek/community-2026-12-09.sqlite
```

Kopyayı canlı sunucudan ayrı bir `ACADEMY_DB` hedefiyle açıp veri bütünlüğünü ve oturum akışını doğrula. Yazmaları durdurmadan SQLite ana dosyasını tek başına kopyalama. Yayın sürümünü değiştirirken bir yedek al, aynı HTTPS kökenini koru, yeni üretim paketini oluştur ve Node servisini yeniden başlat. Daha eski şemaya dönüş gerekirse önceki uygulama paketiyle ona ait yedeği birlikte, ayrı bir test hedefinde doğrula.

## Yayın kararı

Yerel web sürümü, tek Node süreci ve SQLite ile doğrulanıyor. Ücretsiz canlı barındırma, kalıcı disk, veri erişim sınırları, gerçek TLS ve geri yükleme provasının birlikte doğrulanması gerekiyor. Pilotun koşulları [güvenlik kontrol listesinde](SECURITY_CHECKLIST.md). Android ve iOS için fiziksel cihaz ve mağaza koşulları [mobil sürüm belgesinde](docs/mobile-release.md).

GitHub dalı kaynak kodunu taşır. GitHub Pages statik dosya sunar. Topluluk ve Klanlar için Node.js API’yi ve kalıcı SQLite dosyasını çalıştıran doğrulanmış bir barındırma gerekir.
