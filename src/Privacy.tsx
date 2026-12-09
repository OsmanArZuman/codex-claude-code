export function Privacy() {
  return <>
    <div className="page-heading"><h1>Gizlilik ve yerel veriler</h1><p>Agent Academy · Özel test sürümü</p></div>
    <div className="card article">
      <h2>Cihazındaki Academy kayıtları</h2>
      <p>İlerleme, sınav cevapları, uygulama sonuçları, ayarlar ve notlar tarayıcı profilinde ya da kurulu uygulamada saklanır. Cihazlar arasında otomatik eşitleme yapılmaz. Topluluk profilinde görünmesini istersen tamamlanan ders sayısını ve tamamladığın en yüksek seviyeyi ayrıca paylaşabilirsin. Hesap ayarlarından bu özeti kaldırabilirsin.</p>
      <h2>Topluluk hesabı</h2>
      <p>Topluluk sunucusu kullanıcı adını, profilini, gönderilerini, klan katılımlarını ve özel mesajlarını saklar. Parolanın doğrulama özeti ve oturum bilgisi sunucuda tutulur. Profil ve topluluk gönderileri giriş yapmış kullanıcılar tarafından görülebilir. Klan içeriği üyelik ve rol kurallarına tabidir.</p>
      <h2>Özel mesajlar ve şikâyetler</h2>
      <p>Mesaj alma varsayılan olarak kapalıdır. İkiniz de izin verdiğinizde ve birbirinizi takip ettiğinizde mesajlaşabilirsiniz. Mesaj geçmişini konuşmanın katılımcıları görür. Bir mesajı şikâyet edersen mesajdan bir bölüm ve şikâyet nedenin yetkili moderatörlere iletilir.</p>
      <h2>Yedekler ve harici bağlantılar</h2>
      <p>Bir JSON yedeği oluşturursan dosya notlarını ve ilerlemeni içerebilir. Dosyayı kaydettiğin veya paylaştığın hedefi işletim sisteminin penceresinden sen seçersin. Mobil uygulama paylaşım için cihazda geçici bir kopya hazırlar. Dış kaynakları açtığında ilgili hizmet kendi gizlilik koşullarını uygular.</p>
      <h2>Verileri saklama ve silme</h2>
      <p>Yerel kayıtları Ayarlar ekranından silebilirsin. Bir tarayıcı profiliyle başka bir cihaz arasında geçiş yaparken JSON yedeğini kullanabilirsin. Topluluk hesabı ayarından kapatma istediğinde hesap devre dışı kalır ve veri silme talebi yöneticiye iletilir. Sunucu kayıtlarının silinmesi yönetici incelemesi gerektirir.</p>
      <a className="text-link" href="#/ayarlar">Ayarlar ve yedeklemeye dön</a>
    </div>
  </>
}
