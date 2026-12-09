# Agent Academy · Mobil sürüm ve mağaza hazırlığı

**2.2.0 özel test sürümü · 3 Aralık 2026**

Agent Academy bugün dört seviyede 19 ders, 20 soruluk yerleştirme, açıklamalı quizler, çevrimdışı uygulama vakaları, etiketli defter, PDF, dört altyazılı video ve JSON yedekleme sunuyor. Açık bir kusur varken sürüm kişisel kullanımda kalır.

## Mobil temel

Web ve mobil aynı React içeriğini kullanır. Android ve iOS kabuğu Capacitor ile dersleri uygulamanın içine alır. Mobilde temel paket ilk açılışta internet istemez ve tarayıcıya özgü Service Worker güncellemesi kullanılmaz. Mobil güncelleme, imzalı uygulama paketi üzerinden gelir. İlerlemeyi korumak için aynı uygulama kimliği ve imzalama zinciri sürdürülmeli.

| Alan | Bu sürümdeki durum |
|---|---|
| Uygulama kimliği | Android ve iOS için geçici üretim adayı `com.osmanarzuman.agentacademy`. İlk mağaza kaydından önce kesinleştirilmeli. |
| Android | Yerel Gradle projesi, markalı simge ve açılış, yerel içerik, Android geri tuşu, dokunma güvenli alanları. Android yapılandırması minimum API 26, hedef API 37 ve sürüm kodu 20200. |
| iOS | Xcode projesi ve Swift Package Manager bağlantıları. Minimum iOS 16. Simge, açılış ve gizlilik manifesti yapılandırıldı. macOS/Xcode ve cihaz doğrulaması gerekli. |
| Dosyalar ve izinler | Mobil dışa aktarma, cihazın paylaşım ekranına JSON veya PDF verir. Dış linkler sistem tarayıcısıyla açılır. Android FileProvider yalnızca dışa aktarma dizinini paylaşır. |
| Gizlilik | Yerel veri açıklaması ve onaylı silme ekranda mevcut. Hesap, reklam veya analiz hizmeti eklenmedi. Mağaza için HTTPS gizlilik ve destek sayfaları, son sürüm ve SDK’lar üzerinden beyan kontrolü gerekli. |
| İçerik ve marka | Özgün Türkçe temel içerik ve yerel rehber mevcut. Dış materyal hakları ve mağaza açıklamalarında Codex ve Claude Code ile ilişki açık belirtilmeli. |

## Doğrulama kaydı

- Android `:app:assembleDebug` ve `:app:bundleRelease` geçti. APK test imzası doğrulandı ve önceki 2.1.0 ile eşleşti. APK ve imzasız AAB içindeki web dosyaları, üretim derlemesiyle karşılaştırıldı.
- Web üretim derlemesi, 14 birim/içerik testi ve 5 tarayıcı senaryosu geçti. Chromium, çevrimdışı bir kullanıcı yolculuğunu, yedeklemeyi, veri silmeyi ve mobil düzeni çalıştırdı. Pano, dosya paylaşımı ve harici tarayıcı çağrıları simüle edilmiş Android köprüsüyle doğrulandı.
- iOS proje yapısı ve gizlilik manifestinin kaynak listesine dahil oluşu doğrulandı. Fiziksel Android/iPhone, yerel paylaşım ekranı, mağaza incelemesi ve üretim imzası açık.

## Özel Android testi

Android Studio veya komut satırı için Node.js 24, JDK 21, Android SDK Platform 37.0 ve Build Tools 36.0.0 gerekir. Hazır özel test APK'sı varsa Android telefonda Android Studio gerekmez. Uygulama verisini koruyarak farklı bir APK'ya geçmeden önce JSON yedek al. Test imzasıyla kurulu sürüm, mağaza imzasıyla gelen bir pakete doğrudan güncellenemeyebilir.

Yerel derleme:

```sh
npm ci
npm run mobile:sync
cd android
./gradlew :app:assembleDebug
```

Üretim adayı için Gradle görevi `:app:bundleRelease`. Çıktı, imzalama ve mağaza hesabı ayarlanmadan mağazaya gönderilmemeli. İmzalama anahtarı veya parola proje dosyalarına konulmamalı.

## Özel iPhone testi

macOS üzerinde güncel Xcode ile bitmiş web paketini eşitle, Xcode projesini aç ve Xcode’da uygun imzalama takımıyla bağlı iPhone'da derle.

```sh
npm ci
npm run mobile:sync
npx cap open ios
```

Bu bulut ortamında Xcode çalıştırılamadığı için iOS arşivi, imzası ve iPhone davranışı doğrulanmadı. TestFlight ve mağaza dağıtımına ancak cihaz testi, geçerli geliştirici hesabı ve kullanıcının açık yayın kararı sonrası geçilir.

## Cihazda kabul testi

1. Temiz kurulumda uçak modunu aç. İlk açılışta paneli, bir dersi ve PDF’yi dene.
2. Seviye sınavına başla, iki yanıt ver, uygulamayı tamamen kapatıp aç ve taslağı sürdür.
3. Bir quiz bitir, not ekle, kopyalama ve harici kaynak açma davranışını kontrol et.
4. JSON yedeğini cihazın Dosyalar uygulamasına kaydet. İçe aktarmayı onayla. Hatalı dosyayı denediğinde mevcut kayıt korunmalı.
5. Yedek aldıktan sonra silme işlemini önce iptal et, sonra deneme kaydında onayla. Yeniden açılışta kayıt görünmemeli.
6. Telefon dikey/yatay, küçük ekran, açık/koyu tema, sistem yazı boyutu, TalkBack veya VoiceOver ve klavye açıldığında not formunu kontrol et.
7. Aynı imzalı yeni bir yapıya geçerken mevcut not ve quiz geçmişinin korunduğunu doğrula.

Her kusur kaydına cihaz, işletim sistemi, uygulama sürümü, yeniden üretme adımları, beklenen ve gözlenen sonuç eklenir. Kişisel not veya yedek içeriği hata raporuna eklenmez.

## Mağazaya geçiş şartları

| Alan | Kapatılacak iş |
|---|---|
| Ürün | İlan metnindeki bütün işlevler gerçekten kullanılabilir. Ders, video ve seviye kapsamı ekranda ve mağaza metninde olduğu gibi açıklanır. Apple incelemesi için çevrimdışı öğrenme ve etkileşimli uygulama değeri somut inceleme adımlarıyla gösterilir. |
| Kalite | Android ve iPhone'da temiz kurulum, offline ilk açılış, güncelleme, veri silme ve dosya paylaşımı doğrulanmış olmalı. Açık kusur kaldığında sürüm kişisel kullanımda kalır. |
| Geliştirici hesabı | Kimlik ve yaş uygunluğu, hesap türü ve varsa test gerekliliği güncel resmî sayfalardan kontrol edilmeli. Önceki çalışma profilindeki 17 yaş bilgisi hâlâ geçerliyse, kendi adına kayıt uygunluğu doğrulanmadan hesap açılmamalı. |
| Android yayını | Geçerli hedef API, imzalı AAB, Play App Signing, hesap türüne uygulanan test süreci, Data safety, içerik derecelendirmesi, hedef kitle ve destek bilgileri. |
| iOS yayını | Apple'ın o tarihte kabul ettiği Xcode/iOS SDK, imzalı arşiv, App Privacy, gizlilik manifesti, yaş derecelendirmesi, erişilebilirlik beyanı ve inceleme notları. |
| Mağaza dosyaları | Kamuya açık gizlilik ve destek URL’leri, güncel ekran görüntüleri, uygulama adı ve simgeleri, kaynak/telif kayıtları ve Türkçe mağaza açıklaması. |
| Yayın kararı | Özel test hazır olduğunda bile mağaza gönderimi, ücret, sözleşme onayı veya herkese açık erişim ayrı bir yayın adımıdır. |

Güncel mağaza yardım sayfaları bu bulut ağında erişilemedi. Hesap türü, test süresi ve Apple/Google'ın güncel SDK şartları mağaza hazırlığında canlı doğrulanmalı. [Google Play hedef API](https://support.google.com/googleplay/android-developer/answer/11926878) · [Google Play test gereklilikleri](https://support.google.com/googleplay/android-developer/answer/14151465) · [Google Play hesap kaydı](https://support.google.com/googleplay/android-developer/answer/6112435) · [Apple kayıt](https://developer.apple.com/programs/enroll/) · [Apple inceleme kılavuzu](https://developer.apple.com/app-store/review/guidelines/) · [Apple güncel gönderim gereklilikleri](https://developer.apple.com/news/upcoming-requirements/)
