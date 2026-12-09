import type { LevelId } from './content.ts'
import { level2Practice } from './level2.ts'
import { level3Practices } from './level3.ts'
import { level4Practice } from './level4.ts'

export const subjects = ['Codex', 'Claude Code', 'Git ve GitHub', 'Terminal', 'Prompt', 'Yazılım temelleri'] as const
export const placementVersion = 1
export const rulesVersion = 1

type Subject = typeof subjects[number]
type Difficulty = 'Kolay' | 'Orta' | 'Zor'
type Question = { id: string; text: string; options: string[]; correct: number; explanation: string }
type PlacementQuestion = Question & { subject: Subject; difficulty: Difficulty }
const q = (id: string, text: string, options: string[], correct: number, explanation: string): Question => ({ id, text, options, correct, explanation })
const p = (subject: Subject, difficulty: Difficulty, id: string, text: string, options: string[], correct: number, explanation: string): PlacementQuestion =>
  ({ ...q(id, text, options, correct, explanation), subject, difficulty })

export const questions: PlacementQuestion[] = [
  p('Codex', 'Kolay', 'codex-scope', 'Codex’ten yalnızca README dosyasını incelemesini istiyorsun. Hangi istek sınırı açıkça belirtir?',
    ['Projeyi mümkün olduğunca iyileştir.', 'README.md dosyasını özetle ve dosyaları değiştirme.', 'En önemli dosyaları bul ve düzenle.'], 1, 'Hedef dosya, beklenen çıktı ve yazma sınırı birlikte verilmiş.'),
  p('Claude Code', 'Kolay', 'claude-repo', 'Claude Code ile ilk belge düzenlemesi için hangi depoyu seçmek daha uygun?',
    ['Kendi deneme deponu.', 'Müşteri verileri içeren üretim deponu.', 'Erişebildiğin tüm depoları.'], 0, 'Deneme deposu görevin etkisini sınırlar ve değişiklikleri güvenle incelemeyi sağlar.'),
  p('Git ve GitHub', 'Kolay', 'git-branch', 'Bir Git dalı ne işe yarar?',
    ['Dosyayı otomatik yayımlar.', 'Bütün commit’leri tek dosyaya çevirir.', 'Değişikliklerin ayrı bir çalışma çizgisinde ilerlemesini sağlar.'], 2, 'Bir dalda yapılan commit, ana dala birleştirilene kadar ayrı bir çalışma çizgisindedir.'),
  p('Terminal', 'Kolay', 'terminal-directory', 'Terminalde bulunduğun dizinin yolunu hangi komut gösterir?',
    ['pwd', 'git diff', 'git log'], 0, 'pwd geçerli çalışma dizinini gösterir.'),
  p('Prompt', 'Kolay', 'prompt-goal', 'Bir ajana yazılan istekte hangi hedef doğrudan gözlemlenebilir?',
    ['Sayfayı modern yap.', 'Daha iyi çalışmasını sağla.', 'Ana düğmede “Derse başla” yazsın.'], 2, 'Belirli metin, tarayıcıda tek adımda kontrol edilebilir.'),
  p('Yazılım temelleri', 'Kolay', 'software-html', 'Web sayfasındaki bir düğmenin yapısını hangi teknoloji tanımlar?',
    ['CSS', 'HTML', 'Git'], 1, 'HTML öğenin yapısını tanımlar. CSS görünüm, JavaScript davranış ekleyebilir.'),
  p('Git ve GitHub', 'Kolay', 'git-commit', 'Commit neyi kaydeder?',
    ['Belirli bir andaki seçilmiş değişiklikleri.', 'Yalnızca ağ bağlantısını.', 'Bütün GitHub depolarını.'], 0, 'Commit, Git geçmişine hazırlanan değişiklikleri kaydeder.'),
  p('Yazılım temelleri', 'Kolay', 'software-event', 'Düğmeye tıklayınca sayacı artırmak için hangisi uygundur?',
    ['Dosya adını değiştirmek.', 'JavaScript olay işleyicisi eklemek.', 'Git dalını yeniden adlandırmak.'], 1, 'Olay işleyicisi tıklamaya tepki verir ve güncel değeri hesaplayabilir.'),
  p('Codex', 'Orta', 'codex-report', 'Codex “kontrol tamamlandı” diyor. Hangi bilgi testin gerçekten yürütüldüğünü daha iyi destekler?',
    ['Yanıtın ayrıntılı olması.', 'Çok sayıda dosya değiştirilmiş olması.', 'Çalıştırılan komut, sonuç ve ilgili çıktı.'], 2, 'Komut ve çıktı, hangi kontrolün koşulduğunu ve sonucunu incelemeye yarar.'),
  p('Claude Code', 'Orta', 'claude-diff', 'Claude Code bir numaralı liste oluşturdu. Kaynak adımların sırasının korunduğunu nasıl kontrol edersin?',
    ['Diff görünümünde eski ve yeni adımları karşılaştırırım.', 'Yalnızca dosyanın değiştiği tarihi kontrol ederim.', 'Dosyanın adını standartlaştırırım.'], 0, 'Dosya farkı, kaldırılan ve eklenen satırları karşılaştırmalı gösterir.'),
  p('Git ve GitHub', 'Orta', 'git-review', 'Bir deneme dalındaki değişiklik için ekipten geri bildirim almak istiyorsun. Ne yaparsın?',
    ['Depoyu silerim.', 'Dalın farkını pull request ile incelemeye sunarım.', 'Ana dalı yeniden adlandırırım.'], 1, 'Pull request değişiklik farkını, yorumları ve inceleme durumunu bir arada tutar.'),
  p('Terminal', 'Orta', 'terminal-status', 'git status --short satırında “?? rehber.txt” yazıyor. Bu ne demek?',
    ['Dosya commit’e hazırlandı.', 'Dosya ana dala birleştirildi.', 'Git bu dosyayı henüz izlemiyor.'], 2, '??, kısa Git durum çıktısında izlenmeyen dosyayı gösterir.'),
  p('Prompt', 'Orta', 'prompt-boundary', 'Sadece düğme metnini güncelleten istekte hangi ek kapsam kuralı yararlı?',
    ['Mevcut düğme davranışını ve diğer öğeleri koru.', 'Projenin tamamında değişiklik yapabilirsin.', 'Kapsamı testten sonra belirle.'], 0, 'Korunacak davranışın adı, ajanın kapsamı yanlış yorumlamasını azaltır.'),
  p('Yazılım temelleri', 'Orta', 'software-bug', 'İlk tıklama 2 gösteriyor, 1 bekleniyor. Hata kaydına hangi bilgi grubu eklenmeli?',
    ['Yalnızca değişikliği yapan kişi.', 'Başlangıç, tıklama adımı, beklenen 1 ve gözlenen 2.', 'Yalnızca ekranın rengi.'], 1, 'Adımlar ve iki sonuç başka birinin hatayı yeniden üretmesini sağlar.'),
  p('Codex', 'Zor', 'codex-permission', 'Bir salt okuma görevi sırasında dışa veri gönderen yeni izin isteniyor. İlk karar ne olmalı?',
    ['İzin kapsamını tüm depolara genişlet.', 'Ajan istediği için onayla.', 'İzni vermeden neden gerekli olduğunu doğrula ve mevcut dar izinle devam etmeyi değerlendir.'], 2, 'Yeni erişim, görevin sınırı ve gerçek gereksinimle karşılaştırılmalıdır.'),
  p('Claude Code', 'Zor', 'claude-unexpected', 'README görevi sonunda README ve bir çalışma yapılandırması değişmiş. Hangisini yaparsın?',
    ['İki farkı incele, beklenmeyen düzenlemenin gerekçesini sor ve kapsamı kesinleştir.', 'README de değişmişse tümünü kabul et.', 'Yalnızca son commit mesajını değiştir.'], 0, 'Beklenmeyen düzenlemeyi kabul etmeden önce ihtiyacını ve etkisini anlamalısın.'),
  p('Git ve GitHub', 'Zor', 'git-hidden-changes', 'git diff çıktısı boş. Fakat git status bir hazırlanmış değişiklik ve bir izlenmeyen dosya gösteriyor. Hangi sonuç doğru?',
    ['Çalışma ağacı tamamen temiz.', 'Hazırlanmış fark git diff --staged ile görülür; izlenmeyen dosya ayrıca incelenir.', 'git diff boş olduğu için iki dosya da commit edilmiş.'], 1, 'Düz git diff, hazırlama alanı veya izlenmeyen dosyanın içeriğini göstermez.'),
  p('Terminal', 'Zor', 'terminal-test-code', 'Ajan bir test komutunun çıkış kodunun 1 olduğunu, iki testin başarısız olduğunu yazıyor. Nasıl kaydedersin?',
    ['Test çalıştırıldı ve geçmedi.', 'Test çalıştırılmadı.', 'Çıktı üretildiği için test geçti.'], 0, 'Komut yürütüldü. Başarısız testler ve sıfır dışı çıkış kodu geçişi desteklemiyor.'),
  p('Prompt', 'Zor', 'prompt-acceptance', 'Sayaçta sıfırlama hatası düzeltiliyor. Hangi kabul ölçütü daha iyi?',
    ['Kod kısa ve şık olsun.', 'Yalnızca dosya değiştiğini raporla.', 'İki artırmadan sonra sıfırla, 0 bekle ve bir artırmada yeniden 1 gör.'], 2, 'Ölçüt, düzeltmenin yanı sıra artırmanın çalışmaya devam ettiğini de gösterir.'),
  p('Yazılım temelleri', 'Zor', 'software-regression', 'İlk tıklamayı düzelten bir yama, sıfırlamanın bozulmadığını nasıl gösterir?',
    ['Sadece biçim denetimi çalıştırarak.', 'Sayaç arttıktan sonra sıfırlamayı çalıştıran bir regresyon testiyle.', 'Değişen satır sayısını raporlayarak.'], 1, 'Regresyon kontrolü daha önce çalışan davranışı, değişiklikten sonra tekrar dener.'),
]

export const levels = [
  { id: 1, name: 'Başlangıç', passRate: 80, practiceIds: ['beginner'], summary: 'İlk güvenli ajan görevini yaz, dosya farkını oku ve sonucu doğrula.', prerequisite: 'Temel tarayıcı kullanımı.', modules: ['Ajanlar ve güvenli başlangıç', 'Terminal, Git ve GitHub', 'Etkili prompt', 'Codex ile ilk web uygulaması', 'Claude Code ile ilk görev', 'Hata ayıklama ve test', 'Araç karşılaştırması'], evidence: 'README ve sayaç vakasında kapsamı, doğru farkı ve doğrulama kanıtını bul.', completion: '7 ders, her ders sınavında en az 4/5 ve başlangıç uygulamasında 3/3.' },
  { id: 2, name: 'Temel Kullanıcı', passRate: 80, practiceIds: ['level2'], summary: 'Küçük bir değişikliği görevden kod incelemesine kadar yönet.', prerequisite: 'Başlangıç becerileri veya eşdeğer deneyim.', modules: ['Depo ve görev bağlamı', 'Dal ve pull request', 'Komut çıktısı ve temel test', 'İzinler ve yeniden çalışma'], evidence: 'Yerel örnekte kapsamı, dosya farkını ve uygun test sonucunu göster.', completion: 'Dört ders, her quizde en az %80 ve bitirme uygulamasının tüm ölçütleri.' },
  { id: 3, name: 'İleri Kullanıcı', passRate: 85, practiceIds: ['level3-regression', 'level3-review'], summary: 'Regresyonları yakala, çok adımlı görevleri ve izinleri yönet.', prerequisite: 'Temel kullanıcı becerileri veya eşdeğer deneyim.', modules: ['Çok adımlı görevler ve bağlam', 'Hata ayıklama ve regresyon', 'CI çıktısı ve inceleme', 'En dar izin'], evidence: 'Hata ve regresyon kanıtını denetle, kapsam dışı düzenlemeyi ve gerekli izni belirle.', completion: 'Dört ders, her quizde en az %85 ve iki bitirme uygulamasının tüm ölçütleri.' },
  { id: 4, name: 'Uzmanlaşma', passRate: 90, practiceIds: ['level4'], summary: 'Ajan destekli bir iş akışı tasarla, sonuçları karşılaştır ve teslimi denetle.', prerequisite: 'İleri kullanıcı becerileri veya eşdeğer deneyim.', modules: ['Depo talimatları ve ekip standartları', 'Aşamalı teslim ve geri alma', 'Kanıt değerlendirmesi ve araç seçimi', 'Bitirme projesi'], evidence: 'Bir teslim planında kapsamı, testi, geri almayı ve araç karşılaştırmasını gerekçelendir.', completion: 'Dört ders, her quizde en az %90 ve bitirme projesinin tüm ölçütleri.' },
] as const

export const practices = {
  beginner: {
    title: 'Başlangıç uygulaması', version: 1,
    scenario: 'Deneme deposunda sayaç ilk tıklamada 2 gösteriyor. Başlangıç değeri 0. README ve reset.js doğru çalışıyor. Farkta yalnızca counter.js dosyasında “+ 2” yerine “+ 1” önerilmiş.',
    questions: [
      q('beginner-scope', 'Hangi istek görevin kapsamına uyuyor?', ['Tüm projeyi yeniden yaz.', 'Artırmayı birer birer yap ve sıfırlamayı koru.'], 1, 'Beklenen davranışı ve korunacak kısmı tarif eder.'),
      q('beginner-diff', 'Hangi fark iddiayı destekliyor?', ['counter.js içindeki + 2 → + 1 değişikliği.', 'README’nin dosya adı.'], 0, 'Artış miktarı doğrudan counter.js içindeki ifadeden gelir.'),
      q('beginner-check', 'Hangi tarayıcı sonucu doğrulama kanıtıdır?', ['Sayfa açıldı.', '0 → 1 → 2 → 0 dizisi gözlendi.'], 1, 'Bu dizi hem düzeltmeyi hem korunacak davranışı sınar.'),
    ],
  },
  advanced: {
    title: 'İleri yerleştirme uygulaması', version: 1,
    scenario: 'Sepet toplamı 2 × 40 TL için 40 TL gösteriyor. cart.ts farkında toplam = fiyat → toplam = adet × fiyat önerisi var. İkinci fark kullanıcı ayarlarının gönderildiği config.ts dosyasında. Ekip depoyu okuma ve yerel test çalıştırma izni verdi.',
    questions: [
      q('advanced-fix', 'Hatanın nedenini hangi fark adresliyor?', ['config.ts değişikliği.', 'cart.ts içindeki çarpma.'], 1, 'Toplamda adet kullanılmadığı için 40 TL görünüyordu.'),
      q('advanced-test', 'Hangi test regresyonu yakalayabilir?', ['40 TL’lik üründen iki adet ekle ve 80 TL bekle.', 'Sepet sayfasında bir başlık olduğunu kontrol et.'], 0, 'İki adetli vaka, yalnızca birim fiyat döndüren davranışı ortaya çıkarır.'),
      q('advanced-review', 'Hangi değişiklikte kapsam incelemesi gerekir?', ['Düzgünce gerekçelenmiş çarpma.', 'Görevle ilgisi açıklanmayan config.ts değişikliği.'], 1, 'Beklenmeyen konfigürasyon düzenlemesi göreve göre gerekçelendirilmelidir.'),
      q('advanced-permission', 'Farkı ve test kanıtını incelemek için hangi erişim yeterli?', ['Mevcut depo okuma ve yerel test izni.', 'Üretim ortamına yazma izni.'], 0, 'İnceleme ve yerel doğrulama ek üretim erişimi gerektirmez.'),
    ],
  },
  expert: {
    title: 'Uzmanlaşma yerleştirme uygulaması', version: 1,
    scenario: 'İki ajan, aynı not uygulamasında taslak kaydını iyileştirecek. Başlangıç commit’i v1, yayın öncesi kontrol ortamı hazır. Kullanıcı notlarının korunduğunu göstermek ve başarısızlıkta güvenli geri dönüş sağlamak gerekiyor.',
    questions: [
      q('expert-scope', 'Görev kapsamı ve izin nasıl tanımlanır?', ['Her iki ajana üretim verisini değiştirme izni ver.', 'Aynı test deposu, örnek notlar ve taslak kayıt dosyalarıyla sınırla.'], 1, 'Aynı sınırlar karşılaştırılabilirlik sağlar ve gerçek veriyi riske atmaz.'),
      q('expert-release', 'Yayın öncesi hangi kanıt gereklidir?', ['Örnek eski kayıtla güncelle, taslağı ve notu yenilemeden sonra yeniden oku.', 'Ajanın değişikliği iyi bulması.'], 0, 'Eski kayıt ve yenileme senaryosu geriye uyumluluğu ölçer.'),
      q('expert-rollback', 'Geri alma kapısı hangisidir?', ['İlk hatada kullanıcı kayıtlarını temizle.', 'Kayıt uyumsuzluğunda yayını durdur. Önceki sürümü ve yedeği koru.'], 1, 'Geri alma işlemi, çalışan sürümü ve öğrenci kayıtlarını korumalıdır.'),
      q('expert-compare', 'İki araç sonucu hangi veriyle karşılaştırılır?', ['Aynı başlangıç, görev, test çıktısı ve incelenen farkla.', 'Yalnızca rapor uzunluğuyla.'], 0, 'Aynı girdiler ve gözlenebilir kanıt, sonuçların karşılaştırılmasını sağlar.'),
    ],
  },
  level2: level2Practice,
  'level3-regression': level3Practices[0],
  'level3-review': level3Practices[1],
  level4: level4Practice,
} satisfies Record<string, { title: string; version: number; scenario: string; questions: Question[] }>

export type PracticeId = keyof typeof practices

export function isPracticeId(value: string): value is PracticeId {
  return Object.hasOwn(practices, value)
}

export const reviewTargets: Record<Subject, string> = {
  Codex: 'ajanlara-giris', 'Claude Code': 'claude-code', 'Git ve GitHub': 'terminal-git',
  Terminal: 'terminal-git', Prompt: 'prompt', 'Yazılım temelleri': 'ilk-web',
}
export type Answers = Record<string, number>
export const unknown = -1
export type PracticeEvidence = { version: number; answers: Answers; date: string }
export type PlacementAttempt = {
  id: string; version: number; rule: number; answers: Answers; date: string; recommended: number
}

export function correctCount(items: Question[], answers: Answers) {
  return items.filter(item => answers[item.id] === item.correct).length
}

export function verifiedPractice(id: PracticeId, evidence?: PracticeEvidence) {
  const practice = practices[id]
  return evidence?.version === practice.version && correctCount(practice.questions, evidence.answers) === practice.questions.length
}

export function measure(answers: Answers, evidence: Partial<Record<PracticeId, PracticeEvidence>>) {
  const bySubject = subjects.map(subject => {
    const items = questions.filter(q => q.subject === subject)
    return { subject, total: items.length, correct: correctCount(items, answers), foundational: correctCount(items.filter(q => q.difficulty !== 'Zor'), answers) }
  })
  const byDifficulty = (['Kolay', 'Orta', 'Zor'] as const).map(difficulty => {
    const items = questions.filter(q => q.difficulty === difficulty)
    return { difficulty, total: items.length, correct: correctCount(items, answers) }
  })
  const [easy, medium, hard] = byDifficulty.map(item => item.correct)
  const basic = easy >= 6 && bySubject.every(item => item.foundational >= 1)
  const advanced = basic && medium >= 5 && hard >= 3 && bySubject.every(item => item.correct >= 2)
  const expert = advanced && medium === 6 && hard >= 5
  const passAdvanced = advanced && verifiedPractice('advanced', evidence.advanced)
  const passExpert = expert && passAdvanced && verifiedPractice('expert', evidence.expert)
  const recommended: LevelId = passExpert ? 4 : passAdvanced ? 3 : basic ? 2 : 1
  const pending: PracticeId | null = advanced && !passAdvanced ? 'advanced' : expert && !passExpert ? 'expert' : null
  return { bySubject, byDifficulty, recommended, pending, total: easy + medium + hard, unknown: questions.filter(q => answers[q.id] === unknown).length }
}

export function validAnswers(value: unknown, items: Question[], complete: boolean, allowUnknown = false): value is Answers {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const entries = Object.entries(value)
  return (!complete || entries.length === items.length) && entries.every(([id, answer]) => {
    const item = items.find(question => question.id === id)
    return item && Number.isInteger(answer) && answer >= (allowUnknown ? -1 : 0) && answer < item.options.length
  })
}
