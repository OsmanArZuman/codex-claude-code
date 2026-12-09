# Agent Academy · Ürün gereksinimleri V2

**Durum:** Onaylanan ürün ve mimari tasarımı

**Tarih:** 3 Aralık 2026

2.2.0’da dört seviyenin dersleri, bitirme vakaları ve dört özgün video çalışma alanında tamamlandı. Aşağıdaki MVP bölümü ilk teslim kapsamını belgelemeye devam eder. Güncel sonuçlar [geliştirme durumu](../DEVELOPMENT_STATUS.md) ve [test raporunda](../TEST_REPORT.md).

## 1. Ürün tanımı

Agent Academy, Codex ve Claude Code öğrenmek isteyenlerin tarayıcıda kendi hızlarında ilerlediği, Türkçe ve çevrimdışı öncelikli bir eğitim platformudur. Yeni kullanıcı seviye belirleme sınavını çözebilir veya doğrudan derslere göz atabilir. Deneyimli kullanıcı bildiği konuları atlayabilir, eksiklerini görebilir ve istediği seviyeye geri dönebilir.

Öğrenme döngüsü **öğren → örneği incele → uygula → quiz çöz → kanıtı değerlendir** şeklindedir. Platform üç ayrı bilgiyi gösterir.

| Bilgi | Anlamı |
|---|---|
| Seviye önerisi | Tanı sınavı ve uygun uygulama doğrulamalarına göre önerilen başlangıç noktası |
| Doğrulanmış seviye | O seviyenin yayımlanmış tamamlama ölçütlerini karşılayan öğrenme kaydı |
| İçerik durumu | Hangi modül ve materyallerin yayımlandığı ve hangilerinin çevrimdışı kullanılabildiği |

Günlük hedef veya çalışma serisi bulunmaz. Kullanım için masaüstü uygulaması, hesap ve kişisel API anahtarı gerekmez. Bulut ajanı gerektiren görevler açıkça işaretlenir. Kullanıcı bunları internet erişimi ve uygun araç hesabı olduğunda ilgili ürünün web arayüzünde yapabilir. Simülasyon ve dosya inceleme gibi yerel alıştırmalar çevrimdışı çalışır ve kanıt türü ayrı gösterilir.

**V2 geçişi.** Önceki sürüm yedi Türkçe oturum, görevler, ders sınavları, notlar ve JSON yedeği sunuyor. İlk seviyede bu içerikleri yeniden gruplandırmayı ve ders kimliklerini korumayı öneriyorum. Mevcut tamamlanma işaretleri ve sınavlar geçmiş olarak taşınır. V2 için oluşturulan seviye doğrulamaları kendi ölçütleriyle verilir.

## 2. Dört seviyeli müfredat

Ön koşullar tavsiye niteliğindedir. Yayımlanmış bir içeriği açmak için sınav sonucu gerekmez. Seviye tamamlama ölçütü ise yayımlanmış zorunlu modüller, quiz sonucu ve değerlendirilmiş uygulama kanıtından oluşur. Yalnızca ders işareti, video görüntüleme veya öz değerlendirme ile seviye verilmez.

| Seviye | Beceriler ve ön koşullar | Modüller ve öğrenme hedefleri | Uygulama ve quiz | Tamamlama kriteri |
|---|---|---|---|---|
| **1 · Başlangıç** | Temel tarayıcı kullanımı. Dosya yolu, depo, dal, commit ve ajan görevinin kapsamını anlayabilme. | Ajanlar ve güvenli başlangıç, terminal ve GitHub, etkili prompt, Codex ile ilk web uygulaması, Claude Code ile ilk görev, hata ve test, iki aracın gözlemlenebilir karşılaştırması. Öğrenci bir isteği sınırlar ve bir iddiayı dosyadan doğrular. | Hazır bir README ve sayaç örneğinde dosya farkını yorumla, kabul ölçütünü seç, beklenen/gözlenen çıktıyı eşleştir. Her oturumda 5 açıklamalı soru. Bulut görevleri ek pratik olarak sunulur. | 7 zorunlu oturumu tamamla. Her oturumda en az 4/5. Hazır dosya ve çıktı üzerinde kapsam, doğru fark ve doğrulama kanıtını birlikte göster. |
| **2 · Temel Kullanıcı** | Seviye 1 becerileri veya eşdeğer deneyim. Küçük bir değişikliği baştan sona yönetebilme. | Depoyu ve görev bağlamını okuma, dal ve pull request, komut çıktısını yorumlama, temel testler, izin ve yeniden çalışma. Öğrenci küçük bir işi açık ölçütlerle açar ve sonucunu inceler. | Yerel örnek projede sınırlı değişiklik hazırla. Farktan hedef dosyayı ve yanlış dosyayı ayırt et, uygun test sonucunu ve inceleme yorumunu seç. Modül quizlerinde senaryo soruları. | Zorunlu modül quizlerinin her birinde en az %80. Uygulamada kapsam, fark ve doğrulama olmak üzere üç zorunlu ölçütün tamamı. |
| **3 · İleri Kullanıcı** | Seviye 2 becerileri veya eşdeğer deneyim. Regresyon ve karmaşık değişiklikleri yönetebilme. | Çok adımlı görev ve bağlam yönetimi, tekrarlanabilir hata ayıklama, regresyon testleri ve CI çıktısı, kod incelemesi ve en dar izin. Öğrenci hatayı doğrular, küçük bir düzeltme yapar ve kapsam dışı farkı yakalar. | Hazır hata ve değişiklik farkı üzerinde düzeltmeyi değerlendir. Regresyonu yakalayan testi ve doğru hata çıktısını eşleştir. Bir izin senaryosunda gerekli en dar erişimi belirle. Quizlerde birden fazla kanıta dayalı durum soruları. | Zorunlu modül quizlerinin her birinde en az %85. Hata/regresyon ve izin/inceleme görevlerinin her ikisinde tüm zorunlu ölçütler. |
| **4 · Uzmanlaşma** | Seviye 3 becerileri veya eşdeğer deneyim. Ajan destekli iş akışlarını tasarlama ve denetleme. | Depo talimatları ve ekip standartları, aşamalı teslim ve geri alma, ajan çıktısı ve kanıt değerlendirmesi, izin sınırları, araç seçimi ve bitirme projesi. Öğrenci bir iş akışını gerekçelendirir, başarısızlık halinde geri alma noktasını ve kanıt gereksinimini belirler. | İki ajan çıktısını aynı iş ve başlangıç koşuluyla karşılaştır. Hazır proje üzerinde teslimi aşamalandır, test ve geri alma kapılarını kur. Quizlerde seçeneklerin ödünleşimleri, kanıt ve karar gerekçesi. | Zorunlu modül quizlerinin her birinde en az %90. Bitirme projesinde kapsam/izin, test kanıtı, geri alma ve karşılaştırma ölçütlerinin tamamı. Sonuç yalnızca Agent Academy uzmanlaşma seviyesinin koşullarını ifade eder. |

**Yayın sırası.** MVP’de Seviye 1’in tüm zorunlu içeriği yayımlanır. Seviye 2–4 için hedefler, ölçütler ve yol haritası görünür. Henüz yayımlanmamış modüller sayaca girmez ve o seviyenin tamamlama rozeti kapalı kalır. İleri yerleştirme görevleri ile seviyenin tüm derslerinin yayımlanması ayrı durumlardır.

## 3. Seviye belirleme sınavı

### Soru planı

Öneri sınavı 20 özgün Türkçe sorudan oluşur. Kolay sorular kavramı tanımayı, orta sorular çıktıyı yorumlamayı, zor sorular bir senaryoda kanıt ile kararı ilişkilendirmeyi ölçer. MVP’de tek doğru seçenek ve ayrı **Bilmiyorum** seçeneği kullanılır. Her soru bir konuya ve tek bir güçlük bandına bağlanır.

| Konu | Kolay | Orta | Zor | Örnek ölçüm |
|---|---:|---:|---:|---|
| Codex | 1 | 1 | 1 | Görevin kapsamı, doğrulanmış çıktı, izin kararı |
| Claude Code | 1 | 1 | 1 | Deneme deposu, dosya farkı inceleme, beklenmedik dosya değişikliği |
| GitHub / Git | 2 | 1 | 1 | Depo ve dal, commit/PR, kapsam dışı değişiklik |
| Terminal | 1 | 1 | 1 | Çalışma dizini, durum çıktısı, doğru komut sırası |
| Prompt | 1 | 1 | 1 | Hedef, sınır, doğrulanabilir kabul ölçütü |
| Yazılım temelleri | 2 | 1 | 1 | HTML ve olay, hata üretimi, regresyon kanıtı |
| **Toplam** | **8** | **6** | **6** | **20** |

Doğru cevap 1, yanlış veya **Bilmiyorum** 0 puan. Bilmiyorum ve yanlış cevap saklanırken ayrı tutulur. Gönderim için her soruya bir yanıt gerekir. Taslak çevrimdışı devam edilebilir. Soru açıklamaları gönderimden sonra açılır, konu ve güçlük sonuçları ile önerilen tekrar dersleri gösterilir. Her tekrar, soru seti ve yerleştirme kuralı sürümüyle yerelde ayrı bir deneme olarak kaydedilir.

### Yerleştirme kuralları

En üst karşılanan kural öneriyi belirler. Her kural bir alt seviyenin ölçütlerini de gerektirir. Eşikler pilotla kalibre edilmek üzere önerilmiştir. Kural değişikliği geçmiş denemenin sonucunu sessizce dönüştürmez.

| Öneri | Tam koşul |
|---|---|
| **Seviye 1** | Seviye 2 koşulu sağlanmadı. Sınav atlanırsa panel Seviye 1’i varsayılan başlangıç olarak sunar ve sınav sonucu üretmez. |
| **Seviye 2** | Kolay sorularda en az 6/8 ve altı konunun her birinde kolay veya orta sorulardan en az bir doğru. |
| **Seviye 3** | Seviye 2 + ortada en az 5/6 + zorda en az 3/6 + her konuda toplam en az iki doğru + **İleri uygulama doğrulaması**. |
| **Seviye 4** | Seviye 3 + ortada 6/6 + zorda en az 5/6 + **Uzmanlaşma uygulama doğrulaması**. |

**İleri uygulama doğrulaması.** İki yerel senaryo. Birinde yanlış ve doğru regresyon kanıtını ayırt eder ve değişiklik farkında hatanın yerini bulur. Diğerinde kapsam dışı dosyayı ve en dar gerekli izni belirler. Dört zorunlu kontrolün tamamı gerekir.

**Uzmanlaşma uygulama doğrulaması.** Bir görev planında kapsam ve izin, yayın öncesi doğrulama, geri alma noktası ve iki araç sonucu için karşılaştırılabilir kanıt alanları değerlendirilir. Dört zorunlu kontrolün tamamı gerekir. Yerel vakada sürümlü girdiler ve beklenen sonuçlar bulunur. Gerçek bir bulut çalıştırması ayrıca belgelendirilirse kayıt türü ayrı tutulur.

Uygulama kontrolü, hazır dosya farkı, test çıktısı, görev planı veya senaryoda gözlenebilir seçim üzerinden yapılır. Zorunlu kriter yalnızca “yaptım” kutusuyla karşılanmaz. Bir form veya yerel çalışma alanı kullanıcı kodunu çalıştırmadan değerlendirilebilir. Alt seviye pratikleri açılabilir. Zorunlu görev yayımlanmamışsa üst hedef “uygulama doğrulaması bekliyor” olarak gösterilir ve sistem bir alt karşılanan seviyeyi önerir. Önerilen seviyenin dersi yayında değilse panel, ilgili yol haritasını ve erişilebilen pratikleri birlikte sunar.

### Karar tablosu ve sınır testleri

| Kolay / orta / zor | Konu dağılımı | Uygulama kanıtı | Beklenen |
|---|---|---|---|
| 5 / 6 / 6 | Her konuda doğru var | İkisi de var | Seviye 1. 17/20 toplam puan kolay soru eşiğini karşılamaz. |
| 6 / 4 / 0 | Her konuda en az bir temel doğru | Yok | Seviye 2. |
| 8 / 6 / 6 | Tüm konular güçlü | Yok, süresi/sürümü uyumsuz veya görev yayımlanmamış | Seviye 2, üst doğrulama bekler. |
| 8 / 5 / 3 | Her konuda en az iki doğru | İleri geçerli | Seviye 3. |
| 6 / 5 / 3 | Bir konuda yalnızca bir temel doğru | İleri geçerli | Seviye 2. Konu açığı Seviye 3’ü engeller. |
| 8 / 6 / 5 | Her konuda en az iki doğru | İleri ve uzmanlaşma geçerli | Seviye 4 önerisi. Tamamlama rozeti ayrıca değerlendirilir. |
| 0 / 0 / 0 | Tümü Bilmiyorum | Yok | Seviye 1 ve konu bazlı başlangıç önerileri. |

Ek kontroller her eşikte bir eksik doğru, aynı konuya yığılmış doğru cevaplar, eksik deneme, tekrar deneme, başarısız zorunlu uygulama kriteri, içerik/kural sürümü ve üst seviyenin yayında olmaması.

## 4. Kullanıcı akışı ve ekran haritası

| Ekran | İçerik ve temel işlem |
|---|---|
| **Karşılama** | Türkçe kısa giriş, **Seviyeni belirle**, **Derslere göz at** ve varsa **Kaldığın yerden devam et**. Kayıt cihazda tutulur. |
| **Seviye belirleme** | 20 soru, soru konumu, taslağa dönme, Bilmiyorum, değerlendirmeyi başlatma. |
| **Sonuç** | Konu dağılımı, cevap açıklamaları, önerinin gerekçesi, gerekiyorsa uygulama doğrulaması. **Önerilen düzeye git** veya **Başka bir seviyeyi incele**. |
| **Kişisel öğrenme paneli** | Son ders, önerilen seviye, mevcut içerik, doğrulanmış beceri ve sonraki adım. Bağlantı ve çevrimdışı paket durumu görünür. |
| **Seviyeler ve kütüphane** | Dört seviyenin beceri ve modül haritası. Yayında, hazırlıkta ve bağlantı gerekli durumları. Filtre ve önceki seviyelere serbest erişim. |
| **Ders** | Hedef, anlatım, kod/komut, materyal, görev, quiz ve sonuç. Yayımlanmış dersler arasında doğrudan bağlantı. |
| **Uygulama laboratuvarı** | Hazır dosya/çıktıyla yerel alıştırmalar ve harici bulut görevi bağlantıları. Uygulama ölçütleri ve doğrulama geri bildirimi. |
| **Materyaller ve sözlük** | Rehber, prompt, sözlük ve videolar. Kaynak, lisans, dil ve çevrimdışı durumu. |
| **Defter** | Yerel not ekleme, düzenleme, arama ve derse ilişkilendirme. |
| **Ayarlar ve yedek** | İçerik hazırlığı/güncelleme durumu, cihazlar arası senkronizasyon açıklaması, JSON dışa aktarma ve geri yükleme. |

**Yolculuk.** Karşılama → isteğe bağlı yerleştirme → panel → ders → uygulama → quiz → ilerleme değerlendirmesi → sonraki seviye. Sonraki seviye yayında değilse panel mevcut kazanımı gösterir ve erişilebilir tekrar veya pratik önerir. Kullanıcı bağlantısı kesildiğinde yerel bir derste çalışmaya devam edebilir. Harici bağlantıyı açmak istediğinde internet gereksinimi gösterilir.

## 5. Çevrimdışı mimari

**Öneri.** React, TypeScript ve Vite üzerine PWA yaklaşımı. Service Worker, uygulama dosyalarını ve temel ders paketini cihazda hazırlar. IndexedDB, kullanıcı verisini sürümlü ve işlemsel yapıda tutar. Kurulum isteğe bağlıdır ve tarayıcıda kullanım devam eder. Service Worker için HTTPS veya yerel geliştirmede localhost gerekir.

| Katman | Tasarım kararı |
|---|---|
| Uygulama kabuğu ve temel paket | Sürümlü sürüm manifesti. HTML, JS, CSS, Seviye 1 dersleri ve quizleri, yerleştirme soruları, sözlük ve özgün temel PDF önbelleğe alınır. Sürüme ait dosyalar hazır olunca ve sayfa çalışan Service Worker denetimine girince “çevrimdışı hazır” gösterilir. İlk yükleme veya yarım indirme ayrı durumdur. |
| Bağlantı ve içerik durumu | Tarayıcı bağlantı sinyalini, çevrimdışı paket hazırlığını ve harici bir kaynağın erişim hatasını ayrı göster. Ağ sinyali gerçek servis erişiminin tek kanıtı sayılmaz. CDN yazı tipi veya harici görsel, temel akışı engellemez. |
| Kullanıcı verisi | IndexedDB’de ilerleme, quiz ve yerleştirme denemeleri, uygulama kanıtı, taslak, defter ve tercihler. İçerik paketi kullanıcı verisinden ayrı sürümlenir. Tarayıcı depolaması aynı cihaz ve profille sınırlıdır. Cihazlar arasında otomatik eşitleme yoktur. |
| Önceki sürümden geçiş | Mevcut yerel kayıt ilk geçişte doğrulanır. Ders kimlikleri veya açık eşleme tablosuyla IndexedDB’ye tek işlemde kopyalanır. Eski kayıt kaynak olarak korunur. Geçiş tamamlandı işareti aynı işlemde yazılır. Yeniden başlatma çift kayıt üretmez. Bozuk veya desteklenmeyen kayıt kullanıcıya bildirilir, sessizce üzerine yazılmaz. |
| Güncelleme | Yeni paket önce hazırlanır. İndirme kesilirse çalışan sürüm korunur. Yerel kayıt ve taslaklar yazıldıktan sonra güncellemeyi uygula ve yeniden yükle. Birden çok sekmede eski ve yeni sürümün veri uyumluluğu doğrulanır. Eski paket, onu kullanan sekmeler kalmayana kadar korunur. |
| Yedekleme | Şema sürümlü JSON önce doğrulanır ve özet sunulur. Onaydan sonra bir IndexedDB işlemiyle mevcut veri değiştirilir. Hatalı dosya, kota veya işlem hatasında önceki kayıt korunur. V1 yedeği dönüştürülebilir olmalı. |
| Depolama kaybı | Tarayıcı verisinin silinmesi ve kota davranışı açıklanır. Depolama başarısızsa arayüz hatayı gösterir. Uygun tarayıcılarda kalıcı depolama isteği değerlendirilebilir. JSON yedekleme kurtarma yoludur. |

Dış videolar bağlantı olarak açılır. Çevrimdışı video ancak lisansı açıkça doğrulanmış veya Agent Academy için özgün hazırlanmışsa ayrı, isteğe bağlı bir paket olabilir. Gerçek Codex ve Claude Code görevleri harici ve çevrimiçi kalır. Uygulama içi offline pratik, bu görevlerin sonucunu otomatik olarak doğrulamaz.

## 6. Eğitim materyali ve kayıt modeli

| Varlık | İlişki ve gerekli alanlar |
|---|---|
| **Seviye** | Kimlik, sıra, ad, ön koşullar, kazanımlar, modül kimlikleri, tamamlama kuralı ve yayın durumu. |
| **Modül / Ders** | Modül bir seviyeye bağlı. Dersin kalıcı kimliği, sıra, süre, ön bilgi, hedefler, anlatım, materyal referansları, quiz ve görevleri var. |
| **Öğrenme hedefi** | Ders/modül kimliği, gözlemlenebilir beceri, ilgili soru ve doğrulama ölçütleri. |
| **Materyal** | Kimlik, tür, başlık, dil, içerik sürümü, ilişkili dersler, biçim, depolama konumu, kaynak, hak sahibi, lisans ve erişim tipi. Erişim tipi temel pakette, isteğe bağlı yerel paket veya harici. |
| **Materyal türleri** | Yazılı bölüm, açıklamalı kod/komut, PDF rehber, video, sözlük terimi, prompt örneği, özgün ders özeti. PDF ve paketli medya için dosya boyutu ve sürüm manifesti. Harici kaynakta URL ve son kontrol tarihi. |
| **Quiz / Soru** | Amaç olarak tanı veya ders değerlendirmesi. Soru kimliği, sürüm, konu, güçlük, hedef, seçenekler, puanlama ve açıklama. |
| **Görev / Ölçüt** | İç veya harici mod, adımlar, beklenen kanıt, yerel örnek dosyalar, kabul ölçütleri, internet gereksinimi ve güvenli başlangıç verisi. |
| **Deneme / Yerleştirme** | Tamamlanma zamanı, soru ve kural sürümü, soru kimliğine göre cevap, konu ve güçlük sonucu, önerilen seviye ve gerekçe. Taslak ayrı saklanır. |
| **Uygulama kaydı** | Görev ve ölçüt sürümü, kanıt türü, ölçüt bazında sonuç, doğrulama yöntemi ve tarih. Örnek vaka ile gerçek sistem kanıtı ayrılır. |
| **İlerleme / Öğrenme notu** | Son açılan ders, kayıtlı durum, doğrulanmış seviyeler. Not için tür, metin, ilişki, oluşturma ve düzenleme tarihleri. Kullanıcı notu yerel kullanıcı verisidir. |
| **Yedek / İçerik paketi** | Yedekte veri şeması ve kullanıcı kayıtları. Paket ayrı kimlik, içerik sürümü ve hazır olma durumuna sahiptir. Yedek ders dosyalarını taşımak zorunda değildir. |

İçerik kontrolü, her yayımlanmış dersin gerçek anlatım, açıklamalı örnek, görev, quiz gerekçesi ve kaynak taşımasını arar. Dış materyallerin telif ve kullanım durumu kaydedilir. Eğitim metni ve temel PDF özgün Türkçe hazırlanır. Planlanan bir materyal, kullanıma hazır sayısına dahil edilmez.

## 7. MVP ve geliştirme sırası

**MVP.** Türkçe mobil uyumlu dört seviyeli kütüphane, isteğe bağlı 20 soruluk yerleştirme, Seviye 1’in özgün 7 oturumu, çalışabilir yerel senaryo ve quizler, seviye değerlendirmesi, yerel defter, temel PDF rehber/sözlük/prompt, çevrimdışı kabuk ve ders paketi, V1 veri geçişi, JSON yedekleme. İleri ve uzmanlaşma için birer yerel yerleştirme vakası MVP’ye alındı. Bu iki vaka seviye önerisine kanıt sağlar. Tam modül veya seviye tamamlama kaydı üretmez.

**Sonraki teslimler.** Seviye 2–4’ün tam dersleri, modül görevleri ve bitirme projesi, video koleksiyonu, izinli isteğe bağlı çevrimdışı video paketi. İlk sürümde dış video bağlantıları yalnızca seçilmiş ve kontrol edilmiş içerik hazırsa gösterilir. Sunucu tabanlı senkronizasyon, ücretli API ve uygulama içinden gerçek bulut ajanı çalıştırma kapsam dışıdır.

| Adım | Bağımlılık ve çıkış ölçütü |
|---|---|
| **1 · İçerik ve ölçme temeli** | Onaydan sonra. Dört seviye kataloğu, kararlı ders kimlikleri, 20 soru matrisi, puanlama örnekleri ve Seviye 1 doğrulama rubriği. |
| **2 · Yerel kayıt ve geçiş** | İçerik ve veri kimlikleri belli. IndexedDB, V1 geçişi, taslak, not, yedek, hata ve veri koruma testleri. |
| **3 · Kullanıcı akışı** | Ölçme ve depolama hazır. Karşılama, test, sonuç, panel, dersler, yerel görev ve quiz. Alt seviyelere serbest erişim. |
| **4 · Çevrimdışı paket ve materyaller** | Uygulama akışı kullanılabilir. Service Worker, sürümlü temel paket, bağlantı göstergeleri, özgün PDF ve sözlük, güncelleme akışı. |
| **5 · MVP doğrulama** | Üretim derlemesinde eski sürümden geçiş, çevrimdışı yenileme, mobil/klavye, kayıp depolama ve yedek geri dönüşü. Eşikler için pilot değerlendirmesi daha sonra. |
| **6 · Seviyeleri genişletme** | Modül ve doğrulama görevi birlikte yayımlanır. Aşamalı olarak Seviye 2, 3 ve 4 dersleri, kanıtlar ve video materyalleri eklenir. |

## 8. Test ve kabul kriterleri

Bunlar uygulama geliştirme sırasında yürütülecek testlerdir.

| Alan | MVP kabul ölçütü |
|---|---|
| Yerleştirme | 20 soru ve 8/6/6 güçlük dağılımı otomatik doğrulanır. Konu tabanlı karar tablosu ve her eşik sınırı geçer. Bilmiyorum, tekrar deneme ve kanıt bekleme durumları görünür. |
| Yönlendirme | İlk kullanıcı sınavı atlayabilir. Sonuçtan doğru seviyeye gider. Her yayımlanmış alt seviyeye ulaşabilir. Eksik ders veya seviye tamamlandı gösterilmez. |
| Quiz ve pratik | İnternetsiz doğru/yanlış açıklaması, puanlama, deneme kaydı ve yerel senaryo doğrulaması çalışır. Yalnız ders tamamlama tıklaması seviye vermez. |
| Kalıcılık | Sayfa yenilenince ve tarayıcı kapatılıp açılınca not, taslak, ilerleme ve sonuç geri gelir. Yazma başarısız olursa hata görünür. |
| İlk çevrimdışı hazırlık | Temiz profilde çevrimiçi yükle. Paket hazır göstergesi geldikten sonra ağı gerçek tarayıcı testinde kes. Sayfayı yenile, doğrudan ders adresini aç, bir PDF görüntüle, quiz çöz ve not ekle. |
| Yarım indirme ve harici görev | İlk indirme yarıda kalırsa hazır görünmez. Harici bulut görevi ve dış video erişim gereksinimini gösterir. Temel akış açık kalır. |
| Sürüm güncelleme ve geçiş | V1 kayıt içeren profilde V2’ye geçişi, yeniden başlatmayı ve çift sekmeyi test et. Sonra V2 paket güncellemesini çevrimdışı veya ağ kesintisiyle dene. Yarım güncelleme çalışan sürümü ve kayıtları korur. |
| Yedek | V1 ve V2 geçerli yedekle geri yükleme geçer. Bozuk veya desteklenmeyen JSON, kısmi yazma, iptal ve kota hatası eski kaydı korur. Yeni profilde tamamlanan ders, not ve denemeler doğru görünür. |
| Mobil, masaüstü ve erişilebilirlik | 360 px ve masaüstü boyutunda yatay taşma olmamalı. Menü, quiz, form ve güncelleme klavyeyle kullanılabilmeli. Odak, kontrast, durum duyurusu ve dokunma hedefleri kontrol edilmeli. |
| İçerik ve haklar | Her yayımlanan materyalde gerçek içerik, dil, kaynak ve erişim türü bulunur. Özgün ya da izinli çevrimdışı materyal dışında video dosyası pakete girmez. |

**Öneriyi somutlaştıran örnek.** Bir öğrenci 20 sorunun tamamını doğru cevapladı ve ileri uygulama henüz yayımlanmadı. Panel yüksek konu başarısını gösterir ve Seviye 2’yi önerir. Seviye 3 için uygulama doğrulaması gerektiğini belirtir. Öğrenci Seviye 1 dahil yayındaki bütün konuları seçebilir.

**Onay noktası.** Bu belge ürün planıdır. Uygulama geliştirme, kullanıcının açık onayından sonra başlar.
