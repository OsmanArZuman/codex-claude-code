import { q, tf, type LessonQuestion } from './lesson-questions.ts'
import { level2Lessons } from './level2.ts'
import { level3Lessons } from './level3.ts'
import { level4Lessons } from './level4.ts'

export const modules = [
  'Yapay zekâ ajanlarına giriş', 'Codex', 'Claude Code', 'Terminal ve komut satırı',
  'Git ve GitHub', 'Prompt mühendisliği', 'Yazılım geliştirme temelleri',
  'Hata ayıklama ve test', 'Ajanlarla güvenli çalışma',
] as const

export const sourceCheckDate = '3 Aralık 2026'
export const verifiedSources = ['codexRepo', 'claudeRepo', 'gitSource', 'mdnSource', 'gitDiff', 'nodeTest', 'serviceWorkerSource', 'indexedDbSource'] as const

export const sources = {
  gitDiff: ['Git · git diff belge kaynağı', 'https://github.com/git/git/blob/master/Documentation/git-diff.adoc'],
  nodeTest: ['Node.js · Test çalıştırıcısı belge kaynağı', 'https://github.com/nodejs/node/blob/main/doc/api/test.md'],
  serviceWorkerSource: ['MDN · Service Worker belge kaynağı', 'https://github.com/mdn/content/blob/main/files/en-us/web/api/service_worker_api/index.md'],
  indexedDbSource: ['MDN · IndexedDB belge kaynağı', 'https://github.com/mdn/content/blob/main/files/en-us/web/api/indexeddb_api/index.md'],
  codexRepo: ['OpenAI · Codex proje belgesi', 'https://github.com/openai/codex/blob/main/README.md'],
  claudeRepo: ['Anthropic · Claude Code proje belgesi', 'https://github.com/anthropics/claude-code/blob/main/README.md'],
  gitSource: ['Git · git status belge kaynağı', 'https://github.com/git/git/blob/master/Documentation/git-status.adoc'],
  mdnSource: ['MDN · İlk web sitesi belge kaynağı', 'https://github.com/mdn/content/blob/main/files/en-us/learn_web_development/getting_started/your_first_website/index.md'],
  codex: ['OpenAI · Codex', 'https://developers.openai.com/codex/'],
  cloud: ['OpenAI · Codex Cloud', 'https://developers.openai.com/codex/cloud/'],
  claude: ['Anthropic · Claude Code web', 'https://code.claude.com/docs/en/claude-code-on-the-web'],
  security: ['Anthropic · Güvenlik', 'https://code.claude.com/docs/en/security'],
  approvals: ['OpenAI · Codex güvenliği', 'https://developers.openai.com/codex/agent-approvals-security/'],
  github: ['GitHub · Hello World', 'https://docs.github.com/en/get-started/start-your-journey/hello-world'],
  git: ['Git · git status', 'https://git-scm.com/docs/git-status'],
  mdn: ['MDN · İlk web siteniz', 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Getting_started/Your_first_website'],
  review: ['GitHub · Pull request incelemeleri', 'https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/about-pull-request-reviews'],
} as const

export interface Lesson {
  id: string
  title: string
  summary: string
  minutes: number
  categories: number[]
  prerequisite: string
  objectives: string[]
  sections: [string, string][]
  example: string
  code: string
  mistake: string
  sources: (keyof typeof sources)[]
  exercise: { title: string; tool: string; prerequisite: string; prompt: string; steps: string[]; expected: string; checks: string[]; mode?: 'local' | 'external'; troubleshoot?: string[] }
  quiz: LessonQuestion[]
}

const beginnerLessons: Lesson[] = [
  {
    id: 'ajanlara-giris', title: 'Codex ve yapay zekâ ajanları', summary: 'Bir kodlama ajanının nasıl çalıştığını öğren, ilk güvenli isteğini yaz.', minutes: 25, categories: [0, 1, 8],
    prerequisite: 'GitHub’da bir dosyayı açabilmen yeterli.',
    objectives: ['Bir ajan isteğinde görevi ve dosya sınırını belirlemek', 'Ajanın bir iddiasını kaynak dosyadan doğrulamak'],
    sections: [
      ['Kodlama ajanı nedir?', 'Kodlama ajanı, bir isteği alıp izin verilen çalışma ortamında dosyaları okuyabilen, değişiklik önerebilen ve bazı kontrolleri çalıştırabilen bir araçtır. İşe hangi dosyaları inceleyeceğini anlayarak başlar. Sonuç, ortamına ve verilen izinlere bağlıdır.'],
      ['Görev, sınır, doğrulama', 'Önce hedefi yaz. Ardından ajanın kullanabileceği dosyaları ve izin verilen işlemleri belirt. Son olarak neyi kontrol edeceğini söyle. Bir okuma görevinde çıktı bir paragraf olabilir ve dosya düzenleme izni gerekmeyebilir.'],
      ['Kanıtı kendin kontrol et', 'Bir raporda proje amacı yazıyorsa README dosyasında ilgili cümleyi ara. Dosyada yalnızca başlık varsa projenin amacı bilinmiyor olabilir. Deneme deponda değişen dosyalar görünümünü açarak okuma sınırına uyulup uyulmadığını kontrol et.'],
    ],
    example: 'README dosyan yalnızca bir başlık içeriyorsa beklenen özet, ayrıntılı proje açıklamasının henüz bulunmadığını söyleyebilir.',
    code: 'README.md dosyasını incele.\nProjeyi dosyadaki bilgilerle kısaca özetle.\nDosya değiştirme. Bilgi eksikse belirt.',
    mistake: 'Akıcı bir yanıtı kanıt olarak görmek. Her önemli iddiayı dosyada ara.',
    sources: ['codex', 'cloud', 'codexRepo'],
    exercise: { title: 'İlk ajan incelemen', tool: 'Codex Web', prerequisite: 'README dosyası olan bir deneme deposu.', prompt: 'README.md dosyasını incele. Yalnızca dosyada gördüğün bilgiyi özetle. Dosya değiştirme. Ayrıntı eksikse belirt.', steps: ['Deneme deponu seç ve promptu gönder.', 'Yanıttaki bir iddiayı README içinde bul.', 'Değişiklik görünümünü kontrol et.'], expected: 'README ile tutarlı, kısa bir özet ve boş bir değişiklik listesi.', checks: ['Bir iddiayı dosyadan doğruladım.', 'Dosya değişikliği olmadığını kontrol ettim.'] },
    quiz: [
      q('Hangisi daha açık bir görev?', ['Projeye bir bak.', 'README.md dosyasını özetle.'], 1, 'İkinci istek hangi dosyanın okunacağını ve çıktıyı belirtir.'),
      tf('Akıcı bir özet, içeriğin doğru olduğunu kanıtlar.', false, 'İddia kaynak dosyadan kontrol edilir.'),
      q('Bilgi eksikse ajan ne yapmalı?', ['Eksikliği belirtmeli.', 'Tahminini gerçek gibi yazmalı.'], 0, 'Belirsizliği açıkça belirtmek yanlış çıkarımları önler.'),
      tf('Bir inceleme görevi dosya düzenlemeden tamamlanabilir.', true, 'Beklenen çıktı bir rapor olabilir.'),
      q('Dosya yazma sınırı nasıl belirtilir?', ['Hızlı çalış.', 'Dosya değiştirme.'], 1, 'İkinci ifade izin verilen eylemleri sınırlar.'),
    ],
  },
  {
    id: 'terminal-git', title: 'Terminal, dosyalar, Git ve GitHub', summary: 'Dosyaları, dalları ve değişiklikleri güvenle takip et.', minutes: 35, categories: [3, 4],
    prerequisite: 'Bir GitHub deposunda dosya açabilmek.',
    objectives: ['Çalışma konumunu ve Git durumunu okuyabilmek', 'Bir dal farkını GitHub üzerinden incelemek'],
    sections: [
      ['Dosya yolu ve terminal', 'Dosya yolu, dosyanın bir klasör yapısındaki yeridir. Örneğin src/main.tsx, src klasörünün içindeki main.tsx dosyasıdır. Komutlar bir çalışma dizininden yürütülür. Bu yüzden bir ajan terminalinde önce pwd ile konumu kontrol etmek işe yarar.'],
      ['Git durumunu okumak', 'Git dosya değişikliklerini izler. git status --short çıktısında ?? işareti izlenmeyen bir dosyayı gösterir. git diff hazırlama alanına alınmamış izlenen değişiklikleri gösterir. Hazırlanmış fark için git diff --staged kullanılır.'],
      ['Dal, commit ve pull request', 'Dal, değişikliklerin ayrı ilerlediği bir çalışma çizgisidir. Commit, seçilen değişikliklerin kaydıdır. Pull request bir dalın farkını inceleme ve birleştirme için sunar. GitHub web arayüzünde bu işlemleri terminal açmadan da yapabilirsin.'],
    ],
    example: 'Komutları ajanın deneme deposu dizininde çalıştırmasını iste. Durum çıktısıyla iki ayrı fark çıktısını karşılaştır.',
    code: 'pwd\ngit status --short\ngit diff\ngit diff --staged',
    mistake: 'Boş git diff çıktısını temiz çalışma ağacı sanmak. İzlenmeyen dosyalar için git status çıktısını incele.',
    sources: ['github', 'git', 'gitSource'],
    exercise: { title: 'Bir değişikliği dalda incele', tool: 'GitHub', prerequisite: 'Düzenleyebildiğin bir deneme deposu.', prompt: 'Dalımda README.md dosyasına bir satır eklendi. Yalnızca farkı incele ve eklenen satırın amacını özetle. Dosya değiştirme.', steps: ['GitHub’da bir deneme dalı aç.', 'README’ye bir açıklama satırı ekleyip commit oluştur.', 'Dal karşılaştırmasında eklenen satırı aç. İstersen prompt ile ikinci bir inceleme iste.'], expected: 'Bir commit ve dal farkında gözle görülen tek README düzenlemesi.', checks: ['Değişikliği deneme dalına kaydettim.', 'Fark görünümünde eklediğim satırı buldum.'] },
    quiz: [q('Çalışma dizinini hangi komut gösterir?', ['pwd', 'git diff'], 0, 'pwd geçerli dizinin yolunu gösterir.'), tf('Başka bir dalda commit oluşturmak main dalını hemen değiştirir.', false, 'Commit çalışılan dala eklenir.'), q('Hazırlanmış farkı nasıl görürsün?', ['pwd', 'git diff --staged'], 1, 'Bu seçenek hazırlama alanını karşılaştırır.'), tf('Kısa Git durumundaki ??, izlenmeyen dosya anlamına gelir.', true, 'Git dosyayı henüz izlemiyordur.'), q('Bir dalı incelemeye nasıl sunarsın?', ['Pull request', 'Dosya yolu'], 0, 'Pull request değişiklikleri gözden geçirmeye açar.')],
  },
  {
    id: 'prompt', title: 'Etkili prompt mühendisliği', summary: 'Belirsiz fikirleri ölçülebilir ve anlaşılır isteklere dönüştür.', minutes: 30, categories: [5],
    prerequisite: 'Bir dosya farkını okuyabilmek.',
    objectives: ['Hedef, kapsam ve kabul ölçütü yazmak', 'Ajan raporunda doğrulama kanıtını aramak'],
    sections: [
      ['Bağlamı kısa tut', 'Ajan hangi dosyada çalışacağını ve sorunun nerede olduğunu bilmelidir. Ekranda mevcut metni ve hangi metne dönüşmesi gerektiğini belirtmek, uzun bir proje açıklamasından daha faydalı olabilir.'],
      ['Kabul ölçütü gözlemlenebilir olmalı', '“Siteyi iyileştir” isteğinin doğrulama yöntemi belirsizdir. “Ana düğmede Derse başla yazmalı” ifadesi tarayıcıda kontrol edilebilir. Korunacak davranışları da ekle.'],
      ['Yapılan iş ve kontrol', 'Ajanın değiştirdiği dosyaları ve çalıştırdığı testleri ayrı ayrı raporlamasını iste. Çalıştırılamayan bir kontrolün sebebini öğrenirsen elinde kalan işi belirleyebilirsin.'],
    ],
    example: 'Yalnızca düğme etiketini değiştirmek için görünüm, davranış ve kapsamı bir cümleyle sınırla.',
    code: 'index.html içindeki ana düğmenin metnini “Derse başla” yap.\nDüğmenin davranışını ve diğer öğeleri koru.\nYeni metni tarayıcıda kontrol et, çalıştırabildiğin kontrolü bildir.',
    mistake: '“Güzel görünsün” gibi ölçülemeyen bir sonuç istemek. Somut bir ekran veya davranış ölçütü ekle.',
    sources: ['codex', 'security', 'codexRepo', 'claudeRepo'],
    exercise: { title: 'Belirsiz bir isteği yeniden yaz', tool: 'Codex Web', prerequisite: 'Bir HTML dosyası veya ders örneği.', prompt: 'index.html içindeki ana düğmenin metnini “Derse başla” yap. Başka öğeleri değiştirme. Farkı ve tarayıcı kontrolünün sonucunu bildir.', steps: ['Hedefi yaz.', 'İki kapsam sınırı ve bir kabul ölçütü ekle.', 'Ajanın önerisini ölçütlerle karşılaştır.'], expected: 'Gözlemlenebilir sonucu olan bir görev isteği ve kısa inceleme.', checks: ['Görevde hedef ve iki sınır var.', 'Çıktıyı ölçüte göre değerlendirdim.'] },
    quiz: [q('Hangisi ölçülebilir?', ['Site güzel olsun.', 'Düğmede Derse başla yazsın.'], 1, 'Düğme metni tarayıcıda okunabilir.'), tf('Hedef dosyayı belirtmek kapsamı daraltır.', true, 'Beklenen değişiklik alanını belirler.'), q('İstek dışı bir dosya değişirse ne yaparsın?', ['Farkı ve gerekçeyi incelerim.', 'Hemen kabul ederim.'], 0, 'Önce değişikliğin görevle ilişkisini kontrol edersin.'), q('Yapılamayan kontrol nasıl raporlanır?', ['Geçti.', 'Çalıştırılmadı, nedeni şu.'], 1, 'Yürütme gerçekleşmediyse başarı kaydı oluşturulmaz.'), tf('Uzun prompt her zaman daha açıktır.', false, 'Hedef ve doğrulama ölçütü açıklığı belirler.')],
  },
  {
    id: 'ilk-web', title: 'Codex ile ilk web uygulaması', summary: 'Bir sayaç oluştur ve tarayıcıda davranışını doğrula.', minutes: 45, categories: [1, 6],
    prerequisite: 'Bir dalda değişiklik ve ölçülebilir görev isteği hazırlayabilmek.',
    objectives: ['HTML öğesiyle JavaScript olayını ilişkilendirmek', 'Artırma, sıfırlama ve klavye kullanımını doğrulamak'],
    sections: [
      ['Web sayfasının parçaları', 'HTML öğeleri tanımlar, CSS görünümü düzenler, JavaScript davranışı ekler. Bir sayaçta HTML düğmeyi ve değerin yazıldığı öğeyi oluşturur. CSS okunabilirliği sağlar.'],
      ['Olayı dinle, değeri güncelle', 'Düğme tıklaması bir olaydır. JavaScript bu olayı dinler, sayacı artırır ve textContent ile güncel sayıyı gösterir. Sıfırlama düğmesi başlangıç değerini yazar.'],
      ['Tarayıcıda davranışı sınamak', 'Uygun bir önizlemede başlangıçtan başlayarak iki tıklama ve bir sıfırlama yap. Tab ile düğmeye ulaşıp Enter ile etkinleştir. Kontrol çıktısını ekrandaki değer üzerinden kaydet.'],
    ],
    example: 'Bu bağımsız HTML parçasını bir deneme sayfasında açarak iki düğmeyi sınayabilirsin.',
    code: '<p id="count">0</p>\n<button id="add">Artır</button>\n<button id="reset">Sıfırla</button>\n<script>\n  const count = document.querySelector("#count")\n  document.querySelector("#add").onclick = () => {\n    count.textContent = Number(count.textContent) + 1\n  }\n  document.querySelector("#reset").onclick = () => {\n    count.textContent = "0"\n  }\n</script>',
    mistake: 'Yalnızca ilk açılışı kontrol etmek. Art arda artırma, sıfırlama ve klavye adımlarını da dene.',
    sources: ['cloud', 'mdn', 'mdnSource', 'codexRepo'],
    exercise: { title: 'Tarayıcıda çalışan sayaç oluştur', tool: 'Codex Web', prerequisite: 'Deneme deposu ve erişebildiğin tarayıcı önizlemesi.', prompt: 'Deneme dalında 0’dan başlayan, artırma ve sıfırlama düğmeleri olan küçük bir HTML sayacı oluştur. Yerleşik button öğelerini kullan. 0 → 1 → 2 → 0 akışını doğrula ve sonucu bildir.', steps: ['Promptu deneme dalında uygula.', 'Önizlemede artırma ve sıfırlamayı dene.', 'Tab ve Enter ile düğmeyi çalıştır ve bir JavaScript satırını açıkla.'], expected: '0 → 1 → 2 → 0 dizisi ve klavye çalıştırma kanıtı.', checks: ['Değer dizisini doğruladım.', 'Düğmeye klavyeyle ulaşıp etkinleştirdim.'] },
    quiz: [q('Düğmenin yapısını ne tanımlar?', ['HTML', 'Git'], 0, 'HTML düğme öğesini oluşturur.'), q('Tıklama davranışı hangi katmanda?', ['CSS', 'JavaScript'], 1, 'JavaScript olay işleyicisini yürütür.'), tf('Sayfanın açılması sıfırlamanın çalıştığını kanıtlar.', false, 'Sıfırlama düğmesi ayrıca denenir.'), q('Hangi dizi iki davranışı sınar?', ['0', '0 → 1 → 2 → 0'], 1, 'Hem artırma hem sıfırlama gözlenir.'), tf('Yerleşik button öğesi klavyeyle etkinleştirilebilir.', true, 'Tarayıcı düğmenin temel klavye davranışını sağlar.')],
  },
  {
    id: 'claude-code', title: 'Claude Code ile ilk görev', summary: 'Küçük bir belge düzenlemesiyle izinleri ve dosya farkını incele.', minutes: 35, categories: [2, 8],
    prerequisite: 'GitHub dal karşılaştırmasını okuyabilmek.',
    objectives: ['Göreve uygun en dar depo erişimini seçmek', 'Belge değişikliğini dosya farkından değerlendirmek'],
    sections: [
      ['İzinleri görevle eşleştir', 'Bir izin, aracın hangi depoya ve işlemlere erişeceğini belirler. Bir README düzenlemesi için kendi deneme depon yeterlidir. Ürün ekranındaki güncel izin kapsamını okuyup işlemden önce değerlendir.'],
      ['Küçük ve geri alınabilir başla', 'Bir kurulum listesini numaralı hale getirmek açık bir görevdir. Ajanın dosyayı değiştirmesinden sonra fark görünümünde yalnızca amaçlanan dosyanın değiştiğini ve anlamın korunduğunu kontrol et.'],
      ['Erişim yoksa örneği incele', 'Web aracı erişilebilir değilse aşağıdaki örnek fark üzerinden aynı inceleme becerisini çalışabilirsin. Kendi kaydında örnek incelemesi ile gerçek araç çalıştırmasını ayırt et.'],
    ],
    example: 'Eksi satırlar eski biçimi, artı satırlar önerilen biçimi gösterir. Sıra ve komut içeriği korunmuş.',
    code: '- Depoyu aç.\n- README dosyasını oku.\n+ 1. Depoyu aç.\n+ 2. README dosyasını oku.',
    mistake: 'Tek dosya için birden çok depoya gereksiz erişim vermek. Görevin hangi depoya gerçekten ihtiyaç duyduğunu kontrol et.',
    sources: ['claude', 'security', 'claudeRepo'],
    exercise: { title: 'README adımlarını düzenle', tool: 'Claude Code Web', prerequisite: 'Düzenlenebilir deneme deposu ve web erişimi. Erişim yoksa örnek farkı inceleyebilirsin.', prompt: 'README.md içindeki kurulum adımlarını, sırayı ve komutları koruyarak numaralı listeye dönüştür. Başka dosya değiştirme. Farkın kısa özetini ver.', steps: ['Deneme deposu erişimini kontrol et.', 'Promptu uygula veya dersteki örnek farkı incele.', 'Dosya ve içerik kapsamını doğrula. Örnek incelemesi yaptıysan bunu deftere açıkça yaz.'], expected: 'Sırası ve anlamı korunmuş numaralı kurulum adımları.', checks: ['Görevi web aracında çalıştırdım.', 'Yalnızca README’nin değiştiğini doğruladım.'] },
    quiz: [q('Hangi erişim göreve uygun?', ['Yalnız deneme deposu', 'Tüm depolar'], 0, 'İzin görev kapsamı kadar olmalıdır.'), tf('Fark görünümü eklenen ve çıkarılan satırları gösterir.', true, 'Farkı satır düzeyinde inceleyebilirsin.'), q('İlgisiz dosya değişirse ne yaparsın?', ['Otomatik kabul ederim.', 'Farkı inceler ve kapsamı netleştiririm.'], 1, 'Görevin sınırına dönüp sebebi değerlendirirsin.'), tf('Örnek farkı okumak gerçek araç yürütmesi sayılır.', false, 'Bu, ayrı bir inceleme etkinliğidir.'), q('Bir görev gizli değer istiyorsa ne yaparsın?', ['Prompta yapıştırırım.', 'Paylaşmadan gereksinimi değerlendiririm.'], 1, 'Gizli değeri açığa çıkarmadan gerekçeyi inceleyebilirsin.')],
  },
  {
    id: 'test', title: 'Hata ayıklama, inceleme ve test', summary: 'Bir hatayı yeniden üret, küçük bir düzeltmeyi kanıtla.', minutes: 40, categories: [7, 6],
    prerequisite: 'Sayaç örneğini ve bir dosya farkını anlayabilmek.',
    objectives: ['Beklenen ve gözlenen sonucu yazmak', 'Bir düzeltmeyi ve ilgili davranışı yeniden sınamak'],
    sections: [
      ['Hatayı yeniden üret', 'Bir hata raporu adımları, beklenen değeri ve gözlenen değeri içerir. Sayaç örneğinde ilk tıklamanın 1 yerine 2 göstermesi, başlangıç değeri ve tıklama sırasıyla birlikte yazılabilir.'],
      ['Farkı küçük tut', 'Artırma miktarı hatalıysa yalnızca ilgili ifadeyi düzelt. Ajanın değiştirdiği satırı oku ve yeni davranışın neden ortaya çıktığını kendi sözlerinle açıkla.'],
      ['Regresyon kontrolü yap', 'Bir düzeltme daha önce çalışan başka bir davranışı bozabilir. Sayaç yeniden 1 artıyorsa sıfırlamayı da dene. Çalıştırılamayan, başarısız ve geçen kontrolleri ayrı kaydet.'],
    ],
    example: 'Önceki dersin örneğinde +2 kullanarak hatayı üret, ardından +1 ile düzelt.',
    code: '- count.textContent = Number(count.textContent) + 2\n+ count.textContent = Number(count.textContent) + 1',
    mistake: 'Düzenlenen satırı görür görmez hatanın düzeldiğini söylemek. Tarayıcıdaki sonucu yeniden gözle.',
    sources: ['review', 'mdn', 'mdnSource'],
    exercise: { title: 'Sayaç hatasını yeniden üret', tool: 'Codex Web ve tarayıcı', prerequisite: 'Önceki dersin sayaç örneği.', prompt: 'Sayaç 0’dan ilk tıklamada 2’ye çıkıyor, 1 bekleniyor. Yalnızca ilgili davranışı düzelt. Önceki ve sonraki sonucu, sıfırlamanın durumuyla birlikte raporla.', steps: ['İlk tıklamanın sonucunu kaydet.', 'Farktan düzeltmeyi incele.', 'Artırma ve sıfırlamayı kontrol et.'], expected: 'İlk tıklama 1, sıfırlama 0 gösterir.', checks: ['Hatayı önce gözlemledim.', 'Düzeltmeden sonra iki davranışı doğruladım.'] },
    quiz: [q('Hata kaydında ne bulunmalı?', ['Bozuk.', 'Adımlar, beklenen ve gözlenen değer.'], 1, 'Bu bilgiler sorunun yeniden üretilmesini sağlar.'), tf('Küçük düzeltmelerin kontrol edilmesi gerekmez.', false, 'Davranışın değiştiği görülmelidir.'), q('Sıfırlamayı neden tekrar denersin?', ['Daha önce çalışan davranışı kontrol etmek için.', 'Puanı artırmak için.'], 0, 'Bu bir regresyon kontrolüdür.'), tf('Çalıştırılamayan test, başarısız testten farklıdır.', true, 'Birinde sonuç yoktur, diğerinde çalıştırma hatalı davranış göstermiştir.'), q('İlk adım hangisi?', ['Tüm uygulamayı yeniden yaz.', 'Hatayı yeniden üret.'], 1, 'İlk gözlem düzeltmeyi değerlendirmeye temel sağlar.')],
  },
  {
    id: 'karsilastirma', title: 'Codex ve Claude Code karşılaştırması', summary: 'Aynı görevi iki araçta, aynı ölçütlerle değerlendir.', minutes: 40, categories: [1, 2, 8],
    prerequisite: 'Bir ajanın dosya farkını ve kontrol raporunu okuyabilmek.',
    objectives: ['İki araç için aynı başlangıç koşullarını kurmak', 'Kişisel gözlemi ürün iddiasından ayırmak'],
    sections: [
      ['Başlangıç koşullarını eşitle', 'Aynı commit’ten iki deneme dalı oluştur. İki araca da aynı kaynak dosyayı, görevi ve kabul ölçütlerini ver. Başlangıç içerikleri farklı olduğunda sonuçları karşılaştırmak zorlaşır.'],
      ['Kanıtları kaydet', 'Çalışma ortamını, erişim isteklerini, değişen dosyaları, yürütülen kontrolleri ve GitHub adımlarını kaydet. Bir test raporunda komut ve sonucu arayabilirsin.'],
      ['Gözlemin kapsamını belirt', '“Bu görevde dosya farkını kolayca buldum” bir kişisel gözlemdir. Her hesap için bir özelliğin mevcut olduğunu söylemek güncel ürün kaynağı gerektirir. Erişim yoksa ilgili denemeyi yapılmadı olarak işaretle.'],
    ],
    example: 'İki araca da aynı README etiketini değiştirmesini iste. Dosya, izin ve doğrulama satırlarını iki ayrı notta kaydet.',
    code: 'README.md içindeki “Başlangıç” başlığını “Kurulum” yap.\nYalnızca bu başlığı değiştir.\nFarkı, erişim isteklerini ve yaptığın doğrulamayı bildir.',
    mistake: 'Tek senaryodan genel bir üstünlük sonucu çıkarmak. Sonucu görev ve erişim koşullarıyla birlikte yaz.',
    sources: ['approvals', 'security', 'codexRepo', 'claudeRepo'],
    exercise: { title: 'İki araç, aynı görev', tool: 'Codex ve Claude Code', prerequisite: 'Aynı başlangıçtan iki deneme dalı ve araç erişimleri.', prompt: 'README.md içindeki “Başlangıç” başlığını “Kurulum” yap. Başka dosya veya içerik değiştirme. Farkı ve yaptığın doğrulamayı raporla.', steps: ['Aynı commit’ten iki dal aç.', 'Promptu iki araçta uygula. Erişim yoksa ilgili sonucu denenmedi olarak kaydet.', 'Karşılaştırma alanına fark, izin ve doğrulama gözlemlerini yaz.'], expected: 'Aynı ölçütlerle kaydedilmiş iki görev sonucu veya erişim durumunu açıkça belirten bir kayıt.', checks: ['Aynı başlangıç ve promptu kullandım.', 'Gözlemleri ve denenmeyen adımları ayrı kaydettim.'] },
    quiz: [q('Adil karşılaştırmada ne sabit kalır?', ['Başlangıç commit’i ve görev', 'Yalnız süre'], 0, 'İki araç aynı başlangıç koşullarında çalışır.'), tf('Tek görev bir aracın her zaman üstün olduğunu kanıtlar.', false, 'Gözlem yalnızca yürütülen senaryoyu destekler.'), q('Erişilmeyen araç nasıl kaydedilir?', ['Başarısız', 'Denenmedi'], 1, 'Bir yürütme sonucu oluşmamıştır.'), q('Test kanıtı olarak ne aranır?', ['Komut ve sonucu', 'Güvenli bir üslup'], 0, 'Yürütme çıktısı gözden geçirilebilir.'), tf('Ürün iddiaları tarih ve kaynakla gösterilmelidir.', true, 'Özellikler ve erişim şartları zamanla değişebilir.')],
  },
]


export type LevelId = 1 | 2 | 3 | 4
const curriculum = [
  [1, beginnerLessons], [2, level2Lessons], [3, level3Lessons], [4, level4Lessons],
] as const
export const lessons = curriculum.flatMap(([level, items]) => items.map((lesson, index) => ({ ...lesson, level, position: index + 1 })))
export const lessonsForLevel = (level: LevelId) => lessons.filter(lesson => lesson.level === level)
