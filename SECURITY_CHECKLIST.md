# Agent Academy güvenlik ve gizlilik kontrolleri

## Yerel sürümde doğrulananlar

- Parolalarda tuzlu scrypt özeti kullanılır. Oturum anahtarı sunucuda özet olarak saklanır. Çerez `HttpOnly` ve `SameSite=Strict`, HTTPS yapılandırmasında ayrıca `Secure` ve `__Host-` öneklidir. Parola, rol ve kapatma işlemleri gerektiğinde oturumları iptal eder.
- Yazma isteklerinde aynı `Origin` ve JSON gereklidir. Sunucu yalnızca tanımlı Host değerini kabul eder, kişiye bağlı yanıtlara `no-store` ekler ve Service Worker `/api/` isteklerini önbelleğe almaz.
- Kayıt varsayılan olarak kapalıdır. HTTPS yapılandırması açık kaydı kabul etmez. Oturum açmada, davet doğrulamasında, mesajlarda, gönderilerde ve şikâyetlerde hız sınırları vardır. Vekil istemci IP’si açıkça tanımlanan tek bir eş üzerinden değerlendirilir.
- Gönderi, yanıt, kaydedilenler, mesaj ve klan uçları sahiplik, üyelik, rol ve engelleme koşullarını sunucuda uygular. Engellenen profillerden etkileşim, bekleyen klan başvurusundan üye içeriği ve yetkisiz hesaplardan özel konuşma bilgisi alınamaz.
- Mesaj izni varsayılan olarak kapalı. Yeni mesaj için iki tarafın izni ve karşılıklı takip gerekir. Moderasyon yalnızca şikâyet edilen mesajın sınırlı alıntısını görür. Normal üyeler kuyruğu okuyamaz.
- Profil, gönderi, yorum, mesaj, klan ve klan gönderisi şikâyet edilebilir. Yönetici hesap askısı uygulayabilir. Klan görevlileri rol sınırları içinde yeniden katılımı kısıtlayabilir. Kurucu devretmeden hesabını kapatamaz.
- Academy notları, sınav cevapları ve ayrıntılı ilerleme IndexedDB’de kalır. Kullanıcı yalnızca tamamlanan ders sayısını ve tamamladığı en yüksek seviyeyi ayrıca paylaşabilir. İzin kaldırıldığında özet profilden kaldırılır.
- Kullanıcının yazdığı içerik metin olarak işlenir. Harici görseller kullanıcı bağlantıyı açtığında yüklenir. Tarayıcıdan kimlik, konum, kamera ve mikrofon istenmez.
- Hesap kapatma sırasında bütün oturumların iptal edildiği ve talebin yeniden başlatma sonrasında yalnızca yönetici kuyruğunda göründüğü, izole SQLite ile doğrulandı. Kullanıcı giriş ekranında talebin inceleme durumunu görür.

## Genel yayın öncesi açık kontroller

- [ ] Canlı ortamda TLS sertifikası, arka uç ağ sınırı, ters vekilin istemci IP’si başlığını değiştirmesi, oturum çerezleri ve HTTPS çıktı başlıkları doğrulansın.
- [ ] Bağımsız yedekten SQLite geri yükleme provası, yedek erişim izinleri, saklama süresi, ileri geçiş ve geri dönüş gerçek yayın ortamında doğrulansın.
- [ ] Şikâyet yanıt süresi, moderasyon sorumlusu, itiraz ve destek kanalı belirlenip pilotta denensin. Açık kuyruk pilot trafiği altında gözlensin.
- [ ] Hesap ve veri silme talebinin sonuçlandırılacağı süreç, yedeklerden kaldırma takvimi ve hesap/veri erişim taleplerine yanıt süreci doğrulansın. Mevcut ekran oturumu iptal eder ve silme talebini kuyruğa alır.
- [ ] Genç kullanıcıların güvenliği, yöneticinin eriştiği kişisel veri, topluluk kuralları, kullanıcı içeriği ve yürürlükteki gizlilik yükümlülükleri hedef kullanıcı grubu ve ülke için değerlendirilsin.
- [ ] Gerçek cihazlarda ekran okuyucu, uçak modu, dosya paylaşımı, web uygulaması güncellemesi ve Android/iOS gizlilik ve mağaza kabulü doğrulansın.

Yerel test sonuçları ve bilinen sınırlar [test raporu](TEST_REPORT.md) ve [açık işler](KNOWN_ISSUES.md) dosyalarında.
