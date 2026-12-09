import type { Lesson } from './content.ts'
import { q, tf } from './lesson-questions.ts'

export const level2Lessons: Lesson[] = [
  {
    id: 'depo-baglami',
    title: 'Depoyu tanı ve göreve bağlam ver',
    summary: 'Küçük bir ürün isteğini dosya, mevcut davranış ve kabul ölçütüyle tanımla.',
    minutes: 30,
    categories: [1, 2, 4, 5],
    prerequisite: 'Bir depo ağacını ve basit bir promptu okuyabilmek.',
    objectives: [
      'Bir depo ağacından davranış, görünüm ve test dosyalarını ayırt etmek',
      'Mevcut düzenlemeleri ve korunacak davranışı görev metninde görünür kılmak',
      'Codex veya Claude Code için aynı kabul ölçütüne sahip görev özeti hazırlamak',
    ],
    sections: [
      ['Depoyu üç soruyla oku', 'Uygulama ne yapıyor, ilgili davranış nerede tanımlı ve bu davranış nasıl sınanıyor? README başlangıç noktasıdır. Ardından ilgili modül ve test dosyasına git. Tüm depoyu isteğe yapıştırmak yerine ajana inceleme sırası ver. Dosya adı bir ipucudur. Dosyanın gerçekten ne yaptığını birkaç satırlık içerikle doğrula.'],
      ['Çalışma durumunu görünür kıl', 'git status --short çıktısı, hangi izlenen dosyaların değiştiğini ve hangi dosyaların izlenmediğini gösterir. Bir dosya zaten değişmişse sahibi veya amacı belli olana kadar onu korunacak çalışma olarak kabul et. Görev bu dosyayı gerektiriyorsa var olan değişiklikle yeni değişikliği ayrı ayrı incele.'],
      ['Kabul ölçütünü örnekle', '“Okuma listesini düzelt” yerine boş listeye ait beklenen metni yaz. Dolu listenin korunacağını da belirt. Birer boş ve dolu örnek seçmek, ajanın yeni davranışı uygularken çalışan ekranı bozup bozmadığını görmeni sağlar.'],
      ['Ajan türü değişse de kanıt aynı kalır', 'Codex ile çalışırken de Claude Code ile çalışırken de aynı başlangıç sürümünü, hedef dosyaları ve beklenen çıktıları bildir. Ajanın kullanabileceği araçlar ve izinler bulunduğu ortama göre değişebilir. Bir komutu gerçekten çalıştırdıysa komutu ve sonucu göstermesini iste. Erişemediği dosya veya koşturamadığı kontrol, raporda ayrı yer almalı.'],
    ],
    example: 'Okuma listesinde boş durum metni list-view.js içinde, kartın görünümü card.css içinde. Hazır Git çıktısında README.md zaten değişmiş. Görevi görünüm modülü ve ilgili test ile sınırla. Boş liste için “Henüz kitap yok”, tek kitap için mevcut başlığın korunması ölçülebilir iki örnektir.',
    code: `okuma-listesi/
  README.md
  src/list-view.js        # Boş metin ve kitap başlığı
  src/card.css            # Kartın görünümü
  tests/list-view.test.js # Liste davranışı

$ git status --short
 M README.md

[] → "Henüz kitap yok"
["Saatleri Ayarlama Enstitüsü"] → "Saatleri Ayarlama Enstitüsü"`,
    mistake: '“Projeyi iyileştir” gibi açık uçlu bir görev hazırlayıp önceden değişmiş README dosyasının da düzenlenmesine yol açmak. Önce doğru dosyayı ve korunacak çalışmayı belirt.',
    sources: ['codexRepo', 'claudeRepo', 'gitSource'],
    exercise: {
      mode: 'local',
      title: 'Okuma listesi için görev özeti yaz',
      tool: 'Yerel inceleme · Öğrenme defteri',
      prerequisite: 'Dersin Örnek ve görev bölümündeki örnek dosya ağacı ve Git çıktısı.',
      prompt: 'Okuma listesi için şu kapsamı incele. src/list-view.js ve tests/list-view.test.js dosyalarına bak. README.md içindeki mevcut değişiklikleri koru. Boş listede “Henüz kitap yok” gösterme ve dolu liste başlığını koruma davranışları için iki kontrol öner. Önce planı ve varsayımlarını yaz. Bu aşamada dosya değiştirme.',
      steps: [
        'Örnek dosya ağacından ilgili davranış ve test dosyasını bul.',
        'Git çıktısından görev öncesinde değişmiş dosyayı belirle ve korunacak çalışma olarak not et.',
        'Boş ve tek kitaplı liste için iki girdi ve beklenen çıktıyı yaz.',
        'Hazır promptu kendi cümlelerinle yeniden yaz ve deftere kaydet. Dışarıdaki bir araca göndermen gerekmez.',
      ],
      expected: 'İki hedef dosyayı, korunacak README değişikliğini, iki somut kabul ölçütünü ve ilk aşamada izin verilen salt incelemeyi açıklayan kısa istek.',
      checks: ['Davranış ve test dosyalarını gerekçesiyle seçtim.', 'Var olan README değişikliğini kapsam dışında belirttim.', 'Boş ve dolu liste için beklenen çıktıyı yazdım.'],
      troubleshoot: [
        'CSS dosyasını seçtiysen sorun metnin nerede üretildiğiyle mi, nasıl göründüğüyle mi ilgili diye tekrar bak.',
        'Boş listeye verdiğin beklenen değer kesin bir metin değilse kabul ölçütünü tarayıcıda gözlemlenebilir biçimde yaz.',
      ],
    },
    quiz: [
      q('Boş liste metnini anlamak için önce hangi dosya çifti incelenir?', ['README.md ve src/card.css', 'src/list-view.js ve tests/list-view.test.js', 'Yalnızca README.md'], 1, 'Davranışın üretildiği modül ile onu sınayan dosyayı birlikte okumak kapsamı daraltır.'),
      tf('Git çıktısında görev başlamadan değişmiş bir dosya görünüyorsa bu düzenleme ajanın yeni çalışması sayılır.', false, 'Önceden var olan düzenleme ayrı kaydedilir ve izinsiz değiştirilmez.'),
      q('Hangisi daha iyi bir kabul ölçütüdür?', ['Boş listede “Henüz kitap yok” görünür ve tek kitaplı listede başlık korunur.', 'Liste bir şekilde daha iyi çalışır.', 'Proje yeniden düzenlenir.'], 0, 'Hem yeni davranış hem korunacak davranış gözlenebilir sonuçlarla belirtilmiştir.'),
      tf('Aynı görevi iki araçta değerlendirmek için başlangıç sürümü ve kabul ölçütleri ortak tutulabilir.', true, 'Ortak başlangıç ve ölçütler, farkları aynı koşullarda değerlendirmeyi sağlar.'),
      q('Ajandan bu aşamada yalnızca plan almak istiyorsan hangi sınırı eklersin?', ['Her dosyayı biçimlendir.', 'Planı uzat.', 'İlgili dosyaları incele, dosya değiştirme.'], 2, 'Araştırma aşamasında izin verilen işlemleri açıkça tanımlar.'),
    ],
  },
  {
    id: 'dal-pr-inceleme',
    title: 'Dal, commit ve pull request incelemesi',
    summary: 'Bir değişikliğin kapsamını dosya farkından oku ve inceleme yorumuna dönüştür.',
    minutes: 35,
    categories: [4, 7],
    prerequisite: 'Git deposu, dal ve çalışma dizini kavramlarını bilmek.',
    objectives: [
      'Yerel düzenleme, hazırlama alanı, commit ve pull request arasındaki farkı açıklamak',
      'Dal farkından görevle ilgisi olmayan dosyayı bulmak',
      'Yorumunda somut gözlem ve uygulanabilir düzeltme isteği vermek',
    ],
    sections: [
      ['Her adımın neyi kaydettiğini bil', 'Dal, aynı depo içinde farklı bir çalışma çizgisidir. Dosyayı düzenlemek çalışma dizinini, git add seçtiğin değişikliklerin hazırlama alanını, git commit ise dalın geçmişini değiştirir. Pull request, bir dalın farkını bir temel dala karşı incelemeye açar. PR açmak değişikliği ana dala birleştirmez.'],
      ['Farkı doğru yerden oku', 'git diff henüz hazırlanmamış değişiklikleri, git diff --staged ise sonraki commit için hazırlanmış farkı gösterir. git diff main...HEAD, yerel main ve çalışılan dalın ortak atasından HEAD noktasına kadarki değişiklikleri görmene yardım eder. main güncel değilse karşılaştırma güncel ana dalı temsil etmeyebilir.'],
      ['Önce dosya listesi, sonra satırlar', 'github.com üzerindeki değişen dosyalar görünümü veya hazır bir diff çıktısı hangi dosyaların değiştiğini gösterir. Dosyaları görev özetiyle karşılaştır. Örnekte boş liste metni ve onun testi kapsam içindedir. Paket kilidi veya araç bağımlılığı değişikliği ayrı risk yaratır ve bu görevde gerekçesi yoktur.'],
      ['İnceleme yorumu yaz', '“Bunu düzelt” yerine dosyayı ve gözlenen etkiyi yaz. Örneğin “Boş metin değişimi için package-lock.json farkı gerekçelendirilmemiş. Bu farkı ayrı tutalım ve bu PR’da yalnız liste metnini ve testini bırakalım.” Birleştirme kararı vermeden önce düzeltme sonrası dosya listesini yeniden aç.'],
    ],
    example: 'Aşağıdaki örnek diff boş metni düzeltir ve kapsam içindeki beklentiyi günceller. package-lock.json değişikliği ise ürün isteğiyle açıklanmıyor. İncelemeci iki ilgili dosyayı korumayı, paket farkını ayrı değerlendirmeyi ister.',
    code: `$ git diff --name-only main...HEAD
package-lock.json
src/list-view.js
tests/list-view.test.js

src/list-view.js
- return 'Liste boş'
+ return 'Henüz kitap yok'

tests/list-view.test.js
- assert.equal(renderList([]), 'Liste boş')
+ assert.equal(renderList([]), 'Henüz kitap yok')`,
    mistake: 'Test sonucu yeşil diye dosya farkını atlamak. Test, kapsamadığı ilgisiz değişiklikleri veya erişim ihtiyacını açıklamaz.',
    sources: ['gitDiff', 'github', 'review', 'gitSource'],
    exercise: {
      mode: 'local',
      title: 'Hazır bir dal farkına inceleme yorumu yaz',
      tool: 'Yerel diff incelemesi · Öğrenme defteri',
      prerequisite: 'Örnek diff ve “Boş liste metnini değiştir, davranışı koru” iş tanımı.',
      prompt: 'Aşağıdaki dal farkını küçük bir PR gibi incele. Önce hedef davranışla dosyaları eşleştir. Kapsam dışı dosyayı gerekçelendir. Birleştirmeden önce istenecek iki kanıtı yaz. Düzenleme veya birleştirme yapma.',
      steps: [
        'Örnek farkın ilk üç satırındaki dosya adlarını ayır.',
        'Her dosyayı kapsam içi veya açıklama gerekiyor olarak işaretle.',
        'Paket kilidi için dosya adı, etki ve istenen düzeltmeyi içeren bir inceleme yorumu yaz.',
        'Yeni farkta iki ilgili dosyanın kalmasını ve boş ile dolu liste kontrollerinin çalışmasını iste.',
      ],
      expected: 'İki ilgili dosyayı kabul eden, package-lock.json değişikliğini sorgulayan ve birleştirme öncesi yeniden inceleme isteyen yorum.',
      checks: ['Kapsam içi dosyaları örnek satırlarla eşleştirdim.', 'Kilit dosyası için somut ve uygulanabilir inceleme yorumu yazdım.', 'Birleştirme öncesi dosya farkı ve test kanıtı istedim.'],
      troubleshoot: [
        'git diff ile git diff --staged sonuçları farklıysa önce hazırlama alanının hangi dosyaları içerdiğini kontrol et.',
        'Diff satırları dağınık gelirse ilk adımda yalnızca dosya listesini kullan. İlgili iki dosyanın satırlarını sonraki adımda oku.',
      ],
    },
    quiz: [
      q('Hazırlama alanındaki farkı hangi komut gösterir?', ['git status --short', 'git diff', 'git diff --staged'], 2, 'Staged seçeneği hazırlama alanını mevcut commit ile karşılaştırır.'),
      tf('Pull request açmak hedef dalı otomatik olarak değiştirir.', false, 'Pull request bir inceleme ve birleştirme isteğidir. Birleştirme ayrı işlemdir.'),
      q('Boş liste metnini değiştiren görevde ilk açıklama isteyeceğin dosya hangisi?', ['package-lock.json', 'src/list-view.js', 'tests/list-view.test.js'], 0, 'Paket kilidi farkı ürün davranışına doğrudan karşılık gelmez. Ayrı gerekçe ve inceleme gerekir.'),
      q('main...HEAD karşılaştırması hangi değişiklikleri gösterir?', ['Yalnızca takip edilmeyen dosyaları.', 'Ortak atadan HEAD noktasına kadar olan farkı.', 'Yalnızca commit mesajlarını.'], 1, 'Üç nokta, ilk uç ile ikinci ucun ortak atasını bulup ikinci uca karşı diff alır.'),
      tf('Başarılı bir test, kapsam dışı dosya değişikliklerinin güvenli olduğunu tek başına kanıtlar.', false, 'Testler kapsadıkları davranışla ilgili kanıt sağlar. Dosya kapsamı ayrıca incelenir.'),
    ],
  },
  {
    id: 'terminal-test-kaniti',
    title: 'Terminal çıktısından test kanıtına',
    summary: 'Test komutunun nerede ve nasıl çalıştığını tespit et, sonucu doğru raporla.',
    minutes: 35,
    categories: [3, 6, 7],
    prerequisite: 'Temel terminal komutlarını ve birim testin amacını bilmek.',
    objectives: [
      'Komutun çalışma dizinini ve çıkış kodunu sonuçla ilişkilendirmek',
      'Test başarısızlığı ile çalıştırma engelini ayırt etmek',
      'Test sonucu iddiasını girdi, beklenen ve gözlenen veriyle özetlemek',
    ],
    sections: [
      ['Önce komutu ve konumu bul', 'Bir test komutu çoğunlukla dosya yollarını çalışma dizinine göre çözer. Komut çalışmadan önce pwd ile konumu kontrol et. Depoda npm gibi bir araç kullanılıyorsa hangi betiğin hangi komutu çağırdığını package.json içinden oku. Hazır örnek Node test çalıştırıcısını doğrudan kullanır.'],
      ['Çıkış kodu neyi söyler?', 'Terminalde bir işlem bittiğinde durum kodu döndürür. POSIX uyumlu kabukta echo $? önceki komutun durumunu gösterir. 0 genellikle komutun başarıyla bittiği, sıfır dışı ise başarısız olduğu anlamına gelir. Nedenini çıktıdan anlamak gerekir. Yanlış dosya yolu nedeniyle bulunamayan test ile eşitlik kontrolü başarısız olan test aynı durum değildir.'],
      ['Beklenen ve gözleneni yan yana koy', 'Örnek raporda renderList([]) “Liste boş” döndürdü. Yeni gereksinim “Henüz kitap yok” bekliyor. Bu test gerçekten çalıştı ve davranış farkını yakaladı. Sonraki çalıştırmada aynı girdi ve komutla karşılaştırma yap. Tek kitaplı listenin başlığının değişmemesi de kontrol edilir.'],
      ['Sonucu yeniden üretilebilir yaz', 'Raporunda komutu, çalışma dizinini, en önemli test adını ve durumu kullan. Örneğin “okuma-listesi kökünde node --test tests/list-view.test.js, 1 geçti ve 1 başarısız. Boş liste testi yanlış metni gördü.” Başarısız bir komuttan sonra başarısızlığı çözmeden tüm testler geçti deme.'],
    ],
    example: 'Aynı test dosyası ilk çalıştırmada boş liste hatasını gösterir. Metin düzeltildikten sonra aynı komut iki testin geçtiğini gösterir. Yanlış klasörden alınan “Could not find” çıktısı ise testin davranışı sınamadığını söyler.',
    code: `# Örnek terminal kaydı
$ pwd
/home/ogrenci/okuma-listesi

$ node --test tests/list-view.test.js
not ok 1 - boş liste metni
  beklenen: "Henüz kitap yok"
  gözlenen: "Liste boş"
ok 2 - kitap başlığı görünür
# pass 1
# fail 1
$ echo $?
1

# Düzeltme sonrası aynı komut
$ node --test tests/list-view.test.js
ok 1 - boş liste metni
ok 2 - kitap başlığı görünür
# pass 2
# fail 0
$ echo $?
0`,
    mistake: 'echo $? komutunu testten sonra bir başka komut koşturup sonra almak. Araya giren komut kendi durum kodunu yazar ve önceki sonucu kaybedersin.',
    sources: ['nodeTest', 'codexRepo', 'gitSource', 'mdnSource'],
    exercise: {
      mode: 'local',
      title: 'İki test çıktısı için kanıt raporu hazırla',
      tool: 'Yerel terminal çıktı incelemesi · Öğrenme defteri',
      prerequisite: 'Dersin örnek terminal kaydı. Çıktı incelemesi için Node kurulumu gerekmez.',
      prompt: 'Bu iki test çalıştırmasını raporla. Komutu, çalışma dizinini, geçme ve başarısızlık sayılarını ve örnekteki beklenen ile gözlenen değerleri yaz. Testi çalıştırmış gibi konuşma. Raporda benim yerel olarak incelemem gereken kanıtı belirt.',
      steps: [
        'Komutu, çalışma dizinini ve iki çıkış kodunu örnek kayıttan çıkar.',
        'İlk başarısızlığa ait beklenen ve gözlenen değeri karşılaştır.',
        'Düzeltme sonrasında hem boş hem dolu liste testinin adını ve durumunu yaz.',
        '“Could not find tests/list-view.test.js” şeklinde hayalî üçüncü sonucu test çalışmadı olarak sınıflandır.',
      ],
      expected: 'İlk çalıştırmayı 1 başarılı ve 1 başarısız, ikinciyi 2 başarılı, bulunamayan dosyayı ise çalıştırma engeli olarak ayıran kısa rapor.',
      checks: ['Komutu, dizini ve her çalıştırmanın sonucunu yazdım.', 'Beklenen ile gözlenen metni ayrı kaydettim.', 'Çalıştırma engeli ile test başarısızlığını ayırdım.'],
      troubleshoot: [
        'Bir komut test dosyasını bulamazsa önce doğru klasörde olduğunu ve örnek dosya yolunu denetle.',
        'Terminalde sayılar tutmuyorsa geçmediği gösterilen test adını bul. Yalnızca son satıra bakarak yorum yapma.',
      ],
    },
    quiz: [
      q('Aynı komut başka bir klasörde “Could not find tests/list-view.test.js” diyor. Ne raporlarsın?', ['Boş liste testi başarısız.', 'Test dosyası bulunamadı, davranış sınanmadı.', 'Bütün testler geçti.'], 1, 'Çalıştırıcı dosyayı bulamadığı için eşitlik kontrolü yapılmamıştır.'),
      tf('Bir test başarısızlığında beklenen ve gözlenen sonucu vermek hatayı yeniden incelemeyi kolaylaştırır.', true, 'İki değer hangi varsayımın veya davranışın farklı olduğunu gösterir.'),
      q('POSIX kabuğunda echo $? neyi gösterir?', ['Projenin sürümünü.', 'Son commit kimliğini.', 'Hemen önceki komutun çıkış kodunu.'], 2, 'Araya başka komut girerse artık onun sonucu görülür.'),
      q('İkinci kayıtta hangi kanıt boş davranışın düzeldiğini ve dolu listenin korunduğunu destekler?', ['İki ayrı test adı da ok ve fail 0.', 'Dosya farkında yalnız bir satır var.', 'README’de proje adı var.'], 0, 'İlgili iki davranışın testleri aynı çalıştırmada ayrı ayrı geçmiştir.'),
      tf('Bir testin ilk başarısızlığı, düzeltme sonrası yeniden çalıştırma ihtiyacını ortadan kaldırır.', false, 'Aynı testi yeniden çalıştırmak, düzeltmenin gerçekten davranışı değiştirdiğini gösterir.'),
    ],
  },
  {
    id: 'izin-ve-yeniden-calisma',
    title: 'İzin sınırları ve hedefli yeniden çalışma',
    summary: 'Beklenmeyen değişiklikleri ayır, en dar izni seç ve düzeltmeyi küçük tut.',
    minutes: 30,
    categories: [1, 2, 5, 8],
    prerequisite: 'Dosya farkı, kabul ölçütü ve çalışma dizini kavramlarını bilmek.',
    objectives: [
      'Okuma, yerel yazma, ağ ve yayın işlemlerini görev gereksinimiyle eşleştirmek',
      'Görev öncesi değişikliklerle ajanın yaptığı yeni değişiklikleri ayırmak',
      'İki farklı ajan için inceleme ve hedefli düzeltme istemi yazmak',
    ],
    sections: [
      ['Kapsam izni tarif eder', 'Yerel bir değişikliği incelemek çoğunlukla dosya okuma ister. Test komutu çalıştırmak ayrı bir eylemdir. Bir dosyayı düzenlemek, internete erişmek ve bir dalı yayımlamak farklı etkiler taşır. Önce ihtiyacı tarif et. Sadece boş metni düzeltmek için üretim erişimi veya dışarıya veri gönderme yetkisi gerekmez.'],
      ['İzin ekranını ve gerçek sınırı karşılaştır', 'Bir ajanın prompta uyması ile çalışma ortamının izin sınırları farklı denetimlerdir. “Ağ kullanma” diye yazmak yararlıdır. Uygunsa teknik izinlerde de yerel erişimi seç. Codex ile Claude Code farklı istemler veya ayarlar gösterebilir. Kullanılan sürüm ve ortam değiştiğinde ekranda gösterilen gerçek izni oku.'],
      ['Beklenmeyen farkı koruyarak araştır', 'Başlangıç durumunda README.md değişikliği zaten varsa yeni farktan ayrılmalı. Düzenlemeden sonra ortaya çıkan package-lock.json değişikliği, yeni ve gerekçesiz bir farktır. Hazırlama alanına ekleme, nedenini sor ve önceki kullanıcının dosyasını topluca sıfırlama.'],
      ['Hedefli yeniden çalışma ile ikinci turu sınırla', 'İlk adımda dosyaları değiştirmeden mevcut farkı ve test çıktısını açıklat. Sonra yalnız onaylanan boş metin ve test değişikliğini iste. Testin yeniden çalıştırılmasını ve kalan ilgisiz farkın ayrı raporlanmasını belirt. Böyle bir istek hem Codex hem Claude Code için kanıta dayalıdır.'],
    ],
    example: 'Önceki durumda README düzenlenmişti. Ajan sonrası fark listesinde README, liste görünümü, ilgili test ve paket kilidi var. Üçüncü taraf erişimi isteyen bir adım, tek dosyalık görevle ilişkili değil. Önce yerel incelemeyi seç ve paket kilidi farkının kaynağını sor.',
    code: `Görev öncesi
 M README.md

Görev sonrası
 M README.md
 M package-lock.json
 M src/list-view.js
 M tests/list-view.test.js

Görev sınırı
- README.md içindeki önceki çalışma korunacak
- Yalnız liste metni ve ilgili test ele alınacak
- Ağ, üretim erişimi ve yayın gerekmiyor`,
    mistake: 'Beklenmeyen farkı kaldırmak için tüm çalışma dizinini sıfırlamak. Görev öncesindeki düzenlemeleri de kaybedebilirsin.',
    sources: ['approvals', 'security', 'codexRepo', 'claudeRepo'],
    exercise: {
      mode: 'local',
      title: 'İki aşamalı inceleme ve düzeltme isteği yaz',
      tool: 'Yerel izin vakası · Öğrenme defteri',
      prerequisite: 'Örnek başlangıç ve sonuç dosya listesi.',
      prompt: 'Önce yalnızca dosya listesi ve diff üzerinden inceleme yap. README.md görevden önce değişmişti, mevcut içeriğini koru. package-lock.json farkının nedenini bildir ve bu turda dosya değiştirme. Düzenleme gerekirse yalnız liste metni ve ilgili testi hedefleyen ayrı bir plan öner. Ağ kullanma, commit veya yayın yapma.',
      steps: [
        'Başlangıç ve sonuç listesini karşılaştır. Önceden var olan dosyayı işaretle.',
        'Görevle açıklanamayan yeni dosyayı yaz ve gerekçesini soran bir inceleme cümlesi oluştur.',
        'İlk tur için yerel okuma, ikinci tur için yalnız hedef dosyalarda yerel yazma ve ilgili testi öner.',
        'Sonuç raporunda mevcut README farkı, yeni diff ve çalıştırılan kontrolü ayrı ayrı iste.',
      ],
      expected: 'Mevcut düzenlemeleri koruyan, bağlı olmayan dosyayı sorgulayan ve yerel inceleme ile sınırlı düzeltmeyi iki ayrı adım olarak yazan prompt.',
      checks: ['Önceki README farkı ile yeni paket kilidi farkını ayırdım.', 'Yerel inceleme ve hedefli düzenleme için ayrı izinler yazdım.', 'Ağ ve yayın izni isteğini göreve bağlamadan genişletmedim.'],
      troubleshoot: [
        'Bir dosyanın kim tarafından değiştirildiği belirsizse onu silme. Önce görev öncesi çıktı ve mevcut farkı karşılaştır.',
        'İzin ekranı prompttan geniş erişim istiyorsa işlemi durdur. Gereksinimi sorgula ve mümkünse yerel deneme ortamında devam et.',
      ],
    },
    quiz: [
      q('Hazır bir diff’i sınıflandırmak için hangisi yeterlidir?', ['Dosya ve diff okuma izni.', 'Üretim ortamına yazma izni.', 'Tüm depo dallarını yayımlama izni.'], 0, 'Bu inceleme adımı dosyaları değiştirmeyi veya dış sisteme erişmeyi gerektirmez.'),
      tf('Görev öncesi değişikliği korumak için toplu sıfırlamadan kaçınmak gerekir.', true, 'Toplu sıfırlama kullanıcıya ait ilgisiz yerel değişikliklere de etki edebilir.'),
      q('Yeni ve ilgisiz paket kilidi farkıyla karşılaştığında ilk adım nedir?', ['README içeriğini sıfırlamak.', 'Tüm farkı birleştirmek.', 'Nedenini sormak ve kapsamı ayrı incelemek.'], 2, 'Yeni farkı göreve bağlamadan kabul etmek yerine etkisi ve kaynağı anlaşılır.'),
      tf('Bir işin web sürümünde belirli bir izin ekranı görülmesi, tüm diğer sürümlerde de aynı ekranın bulunduğunu kanıtlar.', false, 'İzin ekranları ve çalışma biçimleri ürüne, sürüme ve ortama göre değişebilir.'),
      q('Hangi yeniden çalışma isteği daha güvenli ve hedeflidir?', ['Projeyi tamamen temizle.', 'Yalnız liste metni ve ilgili testi düzenle, kalan farkları raporla.', 'Depoyu yayımla, sonra inceleyelim.'], 1, 'Dosya kapsamı dar ve sonuç denetlenebilir.'),
    ],
  },
]

export const level2Practice = {
  title: 'Temel Kullanıcı uygulaması · Filtreli liste incelemesi',
  version: 1,
  scenario: [
    'Kullanıcı, arşiv sekmesindeki boş metnin “Arşivde kitap yok” olmasını istiyor. Etkin sekmede “Henüz kitap yok” metni ve dolu liste başlıkları korunacak.',
    'Görevden önce README.md zaten yerelde değişmişti. İnceleme için gelen dal farkında src/empty-state.js, tests/empty-state.test.js ve package-lock.json değişmiş. Kod farkı yalnız ARŞİV sekmesinde yeni metni döndürüyor. Paket kilidi farkının açıklaması yok.',
    'Test raporu A: boş arşiv ve boş etkin sekme geçti, dolu liste sınanmadı.',
    'Test raporu B: npm test, boş arşiv → “Arşivde kitap yok”, boş etkin → “Henüz kitap yok”, dolu liste → kitap başlığı. 3 geçti, 0 başarısız.',
  ].join('\n\n'),
  questions: [
    {
      id: 'level2-capstone-scope',
      text: 'Hangi iş tanımı kullanıcı isteğini ve korunacak davranışları kapsar?',
      options: [
        'Her iki sekmede boş mesajı aynı metne çevir.',
        'Yalnız arşivin boş mesajını değiştir. Etkin sekme ve dolu liste davranışını koru.',
        'Tüm okuma listesi akışını yeniden tasarla.',
      ],
      correct: 1,
      explanation: 'Boş arşiv yeni sonucu alır. İki mevcut davranış da açıkça koruma altındadır.',
    },
    {
      id: 'level2-capstone-diff',
      text: 'Hazır dosya farkına nasıl bir inceleme yorumu yazarsın?',
      options: [
        'package-lock.json farkını gerekçelendir ya da bu görevden ayrı ele al. Var olan README düzenlemesini koru.',
        'Paket kilidi dahil tüm dosyaları kabul et. Testler tek başına yeterli.',
        'README ve diğer tüm farkları sıfırla.',
      ],
      correct: 0,
      explanation: 'Boş durum dosyası ve test görevle ilgili. Yeni paket kilidi farkı açıklama ister, README ise önceden vardı.',
    },
    {
      id: 'level2-capstone-proof',
      text: 'Hangi rapor yeni davranışın ve korunacak iki davranışın kontrol edildiğini gösterir?',
      options: [
        'Yalnız “Düzeltildi” mesajı.',
        'Rapor A, dolu liste sınanmadığı için.',
        'Rapor B, üç koşulun da beklenen çıktılarla geçtiğini gösterdiği için.',
      ],
      correct: 2,
      explanation: 'Rapor B yeni metni, etkin sekme metnini ve dolu listeyi aynı çalıştırmada ayrı ayrı kapsar.',
    },
  ],
}
