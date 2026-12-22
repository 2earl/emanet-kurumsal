import type { Catalog } from '../i18n';

/** Turkish for Emanet Kurumsal. Keys are the English sentences exactly as the pages write them. */
export const tr: Catalog = {
  months: [
    'Ocak',
    'Şubat',
    'Mart',
    'Nisan',
    'Mayıs',
    'Haziran',
    'Temmuz',
    'Ağustos',
    'Eylül',
    'Ekim',
    'Kasım',
    'Aralık',
  ],
  monthsShort: ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'],
  messages: {
    Preview: 'Ön izleme',
    'Emanet does not provide its service yet: the company that will run it is still being set up and the agreements are drafts. No requests, sign-ups or agreements are accepted.':
      'Emanet henüz hizmet vermiyor: işletecek şirketin kuruluşu sürüyor ve sözleşmeler taslak. Talep, kayıt veya sözleşme kabul edilmiyor.',
    'Not taking requests yet': 'Henüz talep alınmıyor',
    'If you want to hear when Emanet opens, write to us.':
      'Emanet açıldığında haber almak isterseniz bize yazın.',
    'Emanet is a preview: the company that will run it is still being set up, so 2earl can’t take requests or sign agreements yet.':
      'Emanet bir ön izleme: işletecek şirketin kuruluşu sürüyor, bu yüzden 2earl henüz talep alamıyor ve sözleşme imzalayamıyor.',
    'Emanet doesn’t take requests yet: it is a preview. Write to iletisim@emanet.dev and we will tell you when it opens.':
      'Emanet henüz talep almıyor; şu an bir ön izleme. iletisim@emanet.dev adresine yazarsanız açıldığında size haber veririz.',
    'VAT you withhold (tevkifat)': 'Tevkif ettiğiniz KDV',
    'For a case without expiry: I will withdraw it within 24 hours when the debt is settled or the order lifted, and my organization answers for a wrongful seizure.':
      'Süresi dolmaz dosya için: borç kapandığında veya şerh kalktığında dosyayı 24 saat içinde geri çekeceğim; hatalı yakalamadan kurumum sorumludur.',
    'How long agents look': 'Görevliler ne kadar arasın',
    'I will withdraw this case within 24 hours when the debt is settled or the order lifted. Until then agents keep looking, and my organization answers for a wrongful seizure.':
      'Borç kapandığında veya şerh kalktığında bu dosyayı 24 saat içinde geri çekeceğim. O zamana kadar görevliler aramayı sürdürür; hatalı yakalamadan kurumum sorumludur.',
    'Keep it without expiry': 'Süresiz tut',
    'Keep without expiry': 'Süresiz tut',
    'No expiry': 'Süresi dolmaz',
    'No expiry: agents look until I withdraw it':
      'Süresi dolmaz: görevliler ben geri çekene kadar arar',
    'Until I stop confirming it: it expires unless confirmed every few days':
      'Teyit ettiğim sürece: birkaç günde bir teyit edilmezse kapanır',
    'To pay Emanet': 'Emanet’e ödenecek',
    'No expiry (until withdrawn)': 'Süresi dolmaz (geri çekilene kadar)',
    'Let it expire unless confirmed': 'Teyit edilmezse kapansın',
    'This case has no expiry: agents look for this vehicle until you withdraw it. When the debt is settled or the order lifted, withdraw it within 24 hours.':
      'Bu dosyanın süresi dolmaz: görevliler siz geri çekene kadar bu aracı arar. Borç kapandığında veya şerh kalktığında 24 saat içinde geri çekin.',
    'This case has no expiry now. Withdraw it as soon as the order no longer stands.':
      'Bu dosyanın artık süresi dolmaz. Şerh ortadan kalkar kalkmaz geri çekin.',
    'A case without expiry needs your promise to withdraw it within 24 hours when the debt is settled or the order lifted. Tick the box.':
      'Süresi dolmaz dosya için, borç kapandığında veya şerh kalktığında 24 saat içinde geri çekeceğinizi onaylamanız gerekir. Kutuyu işaretleyin.',
    'Choose whether the case expires.': 'Dosyanın süresinin dolup dolmayacağını seçin.',
    'Not changed': 'Değiştirilmedi',
    'As a buyer that withholds VAT (belirlenmiş alıcı), you pay the withheld part of the VAT to the tax office yourself and declare it; pay Emanet the rest.':
      'KDV tevkifatı yapan alıcı (belirlenmiş alıcı) olarak KDV’nin tevkif edilen kısmını vergi dairesine kendiniz öder ve beyan edersiniz; kalanını Emanet’e ödeyin.',
    'The standing column must be yes or no (evet or hayır).':
      'Süresiz sütunu evet ya da hayır (yes or no) olmalıdır.',
    'A secret is shown once. Prefer a public key: a secret can leak from wherever it is kept.':
      'Gizli anahtar bir kez gösterilir. Açık anahtarı tercih edin: gizli anahtar saklandığı her yerden sızabilir.',
    'API reference': 'API başvurusu',
    Add: 'Ekle',
    'Add a way to sign in': 'Giriş yolu ekle',
    Anywhere: 'Her yerden',
    'Client ID': 'İstemci kimliği',
    'Client ID: <0/>': 'İstemci kimliği: <0/>',
    'Copy the secret now. It won’t be shown again.':
      'Gizli anahtarı şimdi kopyalayın. Bir daha gösterilmeyecek.',
    'Core banking': 'Ana bankacılık',
    'Creating or changing a key needs a recent second factor. <0>Verify it now</0>.':
      'Anahtar oluşturmak ya da değiştirmek için yakın zamanda ikinci adım doğrulaması gerekir. <0>Şimdi doğrulayın</0>.',
    'Every endpoint and how to sign the token: <0>API reference</0>.':
      'Tüm uç noktalar ve belirtecin nasıl imzalanacağı: <0>API başvurusu</0>.',
    'Get a token': 'Belirteç alın',
    'GitHub Actions': 'GitHub Actions',
    'GitLab CI/CD': 'GitLab CI/CD',
    'Google Cloud': 'Google Cloud',
    'How your system proves who it is': 'Sisteminiz kim olduğunu nasıl kanıtlar',
    'Identified by': 'Tanımlayıcı',
    Issuer: 'Yayıncı',
    Audience: 'Hedef kitle',
    'Key created.': 'Anahtar oluşturuldu.',
    'Credential added.': 'Giriş yolu eklendi.',
    'Key set address': 'Anahtar kümesi adresi',
    Label: 'Etiket',
    Networks: 'Ağlar',
    'Networks (optional)': 'Ağlar (isteğe bağlı)',
    'Production server': 'Üretim sunucusu',
    'Public key': 'Açık anahtar',
    'Public key (recommended)': 'Açık anahtar (önerilen)',
    Secret: 'Gizli anahtar',
    'Workload identity': 'İş yükü kimliği',
    'Read cases <0/>': 'Dosyaları okuma <0/>',
    'Send and change cases <0/>': 'Dosya gönderme ve değiştirme <0/>',
    'Read events <0/>': 'Olayları okuma <0/>',
    'Read invoices <0/>': 'Faturaları okuma <0/>',
    'Read cases': 'Dosyaları okuma',
    'Send and change cases': 'Dosya gönderme ve değiştirme',
    'Read events': 'Olayları okuma',
    'Read invoices': 'Faturaları okuma',
    'Signs in with': 'Giriş yolu',
    'Switch off': 'Kapat',
    Off: 'Kapalı',
    Remove: 'Kaldır',
    'To rotate, add the new one, move your system to it, then remove the old one. The client ID stays the same.':
      'Değiştirmek için yenisini ekleyin, sisteminizi ona geçirin, sonra eskisini kaldırın. İstemci kimliği aynı kalır.',
    'Tokens are then given only to requests from these ranges. Leave empty to allow any address.':
      'Belirteç yalnızca bu aralıklardan gelen isteklere verilir. Her adrese izin vermek için boş bırakın.',
    'Workload identity (GitHub Actions, GitLab, Google Cloud)':
      'İş yükü kimliği (GitHub Actions, GitLab, Google Cloud)',
    'Your pipeline or cloud workload exchanges the token its platform gives it for an Emanet token. No secret is stored anywhere.':
      'Derleme hattınız ya da bulut iş yükünüz, platformunun verdiği belirteci bir Emanet belirteciyle takas eder. Hiçbir yerde gizli bilgi saklanmaz.',
    'Your system signs a short token with its private key for each request (private_key_jwt). Emanet and login keep only the public key, so nothing secret can leak from us.':
      'Sisteminiz her istek için özel anahtarıyla kısa bir belirteç imzalar (private_key_jwt). Emanet ve login yalnızca açık anahtarı saklar; bizden gizli bir şey sızamaz.',
    'Your systems call the Emanet API with a token from login.2earl.com that lasts 15 minutes. A key says which system may get one, and how it proves it: a public key, a key set address, your pipeline’s or cloud’s own identity, or a secret.':
      'Sistemleriniz Emanet API’sini login.2earl.com’dan alınan 15 dakikalık bir belirteçle çağırır. Anahtar, hangi sistemin belirteç alabileceğini ve bunu nasıl kanıtlayacağını belirler: açık anahtar, anahtar kümesi adresi, derleme hattınızın ya da bulutunuzun kendi kimliği veya gizli anahtar.',
    curl: 'curl',
    'login reads your public keys from this address, so you rotate them on your side.':
      'login açık anahtarlarınızı bu adresten okur; anahtarları kendi tarafınızda değiştirirsiniz.',
    'Changing API keys needs a second factor in the last 15 minutes.':
      'API anahtarlarını değiştirmek için son 15 dakika içinde ikinci adım doğrulaması gerekir.',
    'Changing API keys needs a second factor in the last 15 minutes. <0>Verify it now</0>.':
      'API anahtarlarını değiştirmek için son 15 dakika içinde ikinci adım doğrulaması gerekir. <0>Şimdi doğrulayın</0>.',
    'Only an owner or admin of this organization on login.2earl.com can manage API keys.':
      'API anahtarlarını yalnızca bu kurumun login.2earl.com’daki sahibi veya yöneticisi yönetebilir.',
    'login.2earl.com can’t be reached just now. Try again in a minute.':
      'login.2earl.com’a şu anda ulaşılamıyor. Bir dakika sonra yeniden deneyin.',
    'Fill in the fields for the way you chose.': 'Seçtiğiniz yolun alanlarını doldurun.',
    'That isn’t a public key we can read. Paste a PEM public key, a certificate, a JWK or a JWK set.':
      'Bu, okuyabildiğimiz bir açık anahtar değil. PEM açık anahtar, sertifika, JWK ya da JWK kümesi yapıştırın.',
    'The key set address must be an https address.':
      'Anahtar kümesi adresi https ile başlamalıdır.',
    'The issuer must be an https address that publishes OpenID keys.':
      'Yayıncı, OpenID anahtarlarını yayımlayan bir https adresi olmalıdır.',
    'Give the subject exactly as your platform puts it in its tokens.':
      'Konuyu platformunuzun belirteçlerinde yazdığı biçimde aynen girin.',
    'The audience must be up to 200 characters.': 'Hedef kitle en fazla 200 karakter olabilir.',
    'The expiry date must be in the future.': 'Son kullanma tarihi ileride olmalıdır.',
    'Write networks as CIDR ranges, like 203.0.113.0/24.':
      'Ağları CIDR aralığı olarak yazın, örneğin 203.0.113.0/24.',
    'This organization has as many keys as login allows. Delete one first.':
      'Bu kurumun login’in izin verdiği kadar anahtarı var. Önce birini silin.',
    'A key holds at most two secrets. Remove the older one first.':
      'Bir anahtarda en fazla iki gizli anahtar olabilir. Önce eskisini kaldırın.',
    'A key needs at least one way to sign in. Add the new one before removing the last.':
      'Anahtarın en az bir giriş yolu olmalıdır. Sonuncuyu kaldırmadan önce yenisini ekleyin.',
    'That key no longer exists.': 'Bu anahtar artık yok.',
    'login.2earl.com refused the change ({0}).': 'login.2earl.com değişikliği reddetti ({0}).',
    'Looking for vehicles yourself?': 'Araçları siz mi arıyorsunuz?',
    'Field agents work in Emanet Saha, with the same 2earl account.':
      'Saha görevlileri aynı 2earl hesabıyla Emanet Saha’da çalışır.',
    'Go to Emanet Saha': 'Emanet Saha’ya git',
    'Where to?': 'Nereye gitmek istersiniz?',
    'Your 2earl account works in more than one Emanet app. Choose one; you can switch any time from emanet.dev.':
      '2earl hesabınız birden fazla Emanet uygulamasında geçerli. Birini seçin; istediğiniz zaman emanet.dev’den değiştirebilirsiniz.',
    'Your organization’s vehicles, invoices and integrations.':
      'Kurumunuzun araçları, faturaları ve entegrasyonları.',
    '2earl staff: reviews, partners, agents and payments.':
      '2earl ekibi: incelemeler, kurumlar, görevliler ve ödemeler.',
    'Field work: vehicles to look for, your work and your earnings.':
      'Saha işi: aranacak araçlar, işleriniz ve kazançlarınız.',
    'Adding a webhook or making a new secret needs a recent second factor. <0>Verify it now</0>.':
      'Webhook eklemek ya da yeni gizli anahtar oluşturmak için yakın zamanda ikinci adım doğrulaması gerekir. <0>Şimdi doğrulayın</0>.',
    'Keep it where your receiver can read it, like a password. Then send a test to check that your receiver accepts the signature.':
      'Alıcınızın okuyabileceği bir yerde, bir parola gibi saklayın. Ardından alıcınızın imzayı kabul ettiğini görmek için bir deneme gönderin.',
    'For the next 24 hours each request is signed with this secret and with the previous one, so your receiver can switch to it without missing an event.':
      'Önümüzdeki 24 saat boyunca her istek hem bu anahtarla hem öncekiyle imzalanır; alıcınız hiçbir olayı kaçırmadan yeni anahtara geçebilir.',
    'New secret': 'Yeni gizli anahtar',
    'Send a test': 'Deneme gönder',
    'Our emails to <0/> don’t arrive: the mailbox refused them or marked them as spam. Your company misses notices of vehicles in custody, cases about to expire and invoices. <1>Tell us the right address</1>, or ask your IT to accept mail from emanet.dev.':
      'E-postalarımız <0/> adresine ulaşmıyor: posta kutusu reddetti ya da spam olarak işaretledi. Şirketiniz yediemine teslim edilen araçların, süresi dolmak üzere olan dosyaların ve faturaların bildirimlerini kaçırıyor. <1>Doğru adresi bize bildirin</1> ya da BT ekibinizden emanet.dev’den gelen postayı kabul etmesini isteyin.',
    'Send again': 'Yeniden gönder',
    'Send the given-up again <0/>': 'Vazgeçilenleri yeniden gönder <0/>',
    'Nothing to send again: it is already on its way.':
      'Yeniden gönderilecek bir şey yok: zaten gönderilmek üzere.',
    'Sending again: <0/>. They go out within a few minutes, with the same <1/>, and are retried as usual.':
      'Yeniden gönderiliyor: <0/>. Birkaç dakika içinde aynı <1/> ile gider ve her zamanki gibi yeniden denenir.',
    'The last 50 of the past 30 days. <0>Send again</0> repeats one with the same <1/>, so a receiver that ignores repeats is safe.':
      'Son 30 günün son 50 gönderimi. <0>Yeniden gönder</0> bir gönderimi aynı <1/> ile yineler; tekrarları yok sayan bir alıcı için güvenlidir.',
    'This webhook is off. Switch it on first; then send again.':
      'Bu webhook kapalı. Önce açın, sonra yeniden gönderin.',
    'Signing secret': 'İmza anahtarı',
    'Verify it now': 'Şimdi doğrulayın',
    'Made <0/>': 'Oluşturuldu: <0/>',
    'The previous secret also signs until <0/>':
      'Önceki anahtar da şu zamana kadar imzalıyor: <0/>',
    'The test was delivered: your address answered <0/> in <1/>.':
      'Deneme teslim edildi: adresiniz <1/> içinde <0/> yanıtı verdi.',
    'The test couldn’t reach your address (no answer within 10 seconds, or the connection was refused).':
      'Deneme adresinize ulaşamadı (10 saniye içinde yanıt yok ya da bağlantı reddedildi).',
    'Your address answered <0/>. Anything other than 2xx counts as a failure: check the signature check and the logs on your side.':
      'Adresiniz <0/> yanıtı verdi. 2xx dışındaki her yanıt başarısız sayılır: kendi tarafınızdaki imza kontrolüne ve kayıtlara bakın.',
    'We call your address when a vehicle reaches custody, a case expires, 2earl rejects a case it couldn’t identify, or an invoice is issued. Each call is signed with the webhook’s own secret: we make it when you add the webhook and show it to you once. Check the <0/> header with it, as the <1>API documentation</1> shows.':
      'Bir araç yediemine teslim edildiğinde, bir dosyanın süresi dolduğunda, 2earl kimliğini doğrulayamadığı bir dosyayı reddettiğinde ya da fatura kesildiğinde adresinizi çağırırız. Her çağrı webhook’un kendi gizli anahtarıyla imzalanır: anahtarı webhook’u eklediğinizde biz oluşturur ve size bir kez gösteririz. <0/> başlığını bu anahtarla, <1>API belgelerinde</1> gösterildiği gibi doğrulayın.',
    'Choose the CSV file': 'CSV dosyasını seç',
    'At most 2 MB and 2,000 rows. Nothing is imported until you have checked it.':
      'En çok 2 MB ve 2.000 satır. Kontrol etmeden hiçbir şey içe aktarılmaz.',
    'Choose the file': 'Dosyayı seç',
    'A PDF, or a photo or scan as JPEG or PNG; at most 10 MB.':
      'PDF ya da JPEG veya PNG fotoğraf veya tarama; en çok 10 MB.',
    'Choose files': 'Dosya seç',
    'Choose a district': 'İlçe seçin',
    Team: 'Ekip',
    'Team and roles': 'Ekip ve roller',
    'Opens login.2earl.com in a new tab': 'login.2earl.com’u yeni sekmede açar',
    'This 2earl account was deleted. Sign in with another account.':
      'Bu 2earl hesabı silindi. Başka bir hesapla giriş yapın.',
    'Switched off: the person who added it no longer manages integrations here':
      'Kapatıldı: ekleyen kişi artık burada entegrasyonları yönetmiyor',
    'Switched off while the organization wasn’t active': 'Kuruluş etkin değilken kapatıldı',
    '2earl uses what you write here only to answer your request. It is deleted a year after the team answers, or when you delete your 2earl account. The check against automated requests is Cloudflare Turnstile.':
      '2earl buraya yazdıklarınızı yalnızca isteğinizi yanıtlamak için kullanır. Ekip yanıtladıktan bir yıl sonra ya da 2earl hesabınızı sildiğinizde silinir. Otomatik isteklere karşı denetim Cloudflare Turnstile ile yapılır.',
    'Complete the check above the button, then send again.':
      'Düğmenin üstündeki denetimi tamamlayın, sonra yeniden gönderin.',
    'The check didn’t pass. Do it again, then send.':
      'Denetim geçilemedi. Yeniden yapın, sonra gönderin.',
    'This form needs JavaScript for a short check against automated requests. Turn it on, or write to <0>iletisim@emanet.dev</0>.':
      'Bu form, otomatik isteklere karşı kısa bir denetim için JavaScript gerektirir. JavaScript’i açın ya da <0>iletisim@emanet.dev</0> adresine yazın.',
    'This form needs JavaScript for a short check against automated requests. Turn it on, or write to iletisim@emanet.dev.':
      'Bu form, otomatik isteklere karşı kısa bir denetim için JavaScript gerektirir. JavaScript’i açın ya da iletisim@emanet.dev adresine yazın.',
    'Requests can’t be checked right now, so they can’t be sent. Try again later, or write to iletisim@emanet.dev.':
      'İstekler şu anda denetlenemiyor, bu yüzden gönderilemiyor. Daha sonra yeniden deneyin ya da iletisim@emanet.dev adresine yazın.',
    'Requests are closed for a moment': 'İstekler kısa süreliğine kapalı',
    'The form can’t check requests right now, so it is closed. Try again later, or write to <0>iletisim@emanet.dev</0>.':
      'Form şu anda istekleri denetleyemiyor, bu yüzden kapalı. Daha sonra yeniden deneyin ya da <0>iletisim@emanet.dev</0> adresine yazın.',
    'Created: <0/>. It belongs to this application and can’t be changed.':
      'Oluşturuldu: <0/>. Bu başvuruya aittir ve değiştirilemez.',
    'Created: the company’s organization. It belongs to this application and can’t be changed.':
      'Oluşturuldu: şirketin kuruluşu. Bu başvuruya aittir ve değiştirilemez.',
    'Emanet always uses a new organization, made for the company now, with you as its only member. An organization you already have can’t be used: its members and settings weren’t part of this application.':
      'Emanet her zaman şirket için şimdi oluşturulan, tek üyesi sizin olduğunuz yeni bir kuruluş kullanır. Mevcut bir kuruluşunuz kullanılamaz: üyeleri ve ayarları bu başvurunun parçası değildi.',
    'This application already has its organization. It can’t be changed.':
      'Bu başvurunun kuruluşu zaten var. Değiştirilemez.',
    '100 to 1,000 vehicles a year': 'Yılda 100 ile 1.000 araç',
    '2earl couldn’t go ahead with your request for <0/> for now. If something has changed, you can ask again.':
      '2earl, <0/> için isteğinizle şimdilik ilerleyemedi. Durum değiştiyse yeniden isteyebilirsiniz.',
    '2earl sent an invitation to <0/>. Open the link in that email while signed in to this account to set up your organization.':
      '2earl, <0/> adresine bir davet gönderdi. Kurumunuzu kurmak için bu hesapla oturum açıkken e-postadaki bağlantıyı açın.',
    '2earl uses what you write here only to answer your request. It is deleted a year after the team answers, or when you delete your 2earl account.':
      '2earl buraya yazdıklarınızı yalnızca isteğinizi yanıtlamak için kullanır. Ekip yanıtladıktan bir yıl sonra ya da 2earl hesabınızı sildiğinizde silinir.',
    '2earl’s team reads your request and answers by email.':
      '2earl ekibi isteğinizi okur ve e-postayla yanıtlar.',
    '2earl’s team will answer by email. You don’t need to do anything until then.':
      '2earl ekibi e-postayla yanıt verecek. O zamana kadar bir şey yapmanız gerekmiyor.',
    'Already on Emanet?': 'Kurumunuz zaten Emanet’te mi?',
    'An address on your 2earl account: the invitation will be sent to it.':
      '2earl hesabınızdaki bir adres: davet bu adrese gönderilir.',
    'Answer goes to': 'Yanıtın gideceği adres',
    'Anything 2earl should know (optional)': '2earl’ün bilmesi gerekenler (isteğe bağlı)',
    'Ask 2earl for an invitation': '2earl’den davet isteyin',
    'Ask again': 'Yeniden iste',
    'Ask for an invitation': 'Davet iste',
    Back: 'Geri',
    Bank: 'Banka',
    'Choose what kind of organization it is.': 'Kurumun türünü seçin.',
    'Choose…': 'Seçin…',
    'Emanet is for organizations that hold seizure orders on vehicles: banks, wealth management companies, law firms and leasing companies. Tell 2earl about yours and the team will answer by email.':
      'Emanet, araçlar üzerinde yakalama şerhi bulunan kurumlar içindir: bankalar, varlık yönetim şirketleri, hukuk büroları ve leasing şirketleri. Kurumunuzu 2earl’e anlatın; ekip e-postayla yanıt verir.',
    'How many vehicles a year, roughly? (optional)': 'Yılda yaklaşık kaç araç? (isteğe bağlı)',
    'If Emanet fits, you get an invitation to set up your organization: company details, documents and the agreement.':
      'Emanet uygunsa kurumunuzu kurmanız için bir davet alırsınız: şirket bilgileri, belgeler ve sözleşme.',
    'If your organization already uses Emanet, ask its administrator to add you to it in your 2earl organization. Then sign in again.':
      'Kurumunuz Emanet’i zaten kullanıyorsa yöneticisinden sizi 2earl kurumuna eklemesini isteyin. Sonra yeniden oturum açın.',
    'Job title (optional)': 'Unvan (isteğe bağlı)',
    'Law firm': 'Hukuk bürosu',
    'Leasing company': 'Leasing şirketi',
    'More than 1,000 vehicles a year': 'Yılda 1.000 araçtan fazla',
    'No email? Look in the spam folder, or write to <0>iletisim@emanet.dev</0>.':
      'E-posta gelmedi mi? İstenmeyen klasörüne bakın ya da <0>iletisim@emanet.dev</0> adresine yazın.',
    'Not sure': 'Emin değilim',
    'Only organizations 2earl has set up can use Emanet. Tell us about yours.':
      'Emanet’i yalnızca 2earl’ün kurduğu kurumlar kullanabilir. Bize kurumunuzu anlatın.',
    'Phone (optional)': 'Telefon (isteğe bağlı)',
    'Request sent. We emailed you a copy.':
      'İstek gönderildi. Bir kopyasını size e-postayla gönderdik.',
    'Send request': 'İsteği gönder',
    Sent: 'Gönderildi',
    'Up to 100 vehicles a year': 'Yılda 100 araca kadar',
    'Use an email address on your 2earl account: the invitation will be sent to it. You can add one in your 2earl account settings.':
      '2earl hesabınızdaki bir e-posta adresini kullanın: davet bu adrese gönderilir. 2earl hesap ayarlarınızdan adres ekleyebilirsiniz.',
    'We have your request': 'İsteğinizi aldık',
    'Asset management company (VYŞ)': 'Varlık yönetim şirketi (VYŞ)',
    'What happens next': 'Sonra ne olur',
    'What kind of organization?': 'Kurumun türü',
    'Your account isn’t part of an organization that uses Emanet.':
      'Hesabınız Emanet’i kullanan bir kurumun üyesi değil.',
    'Your invitation is on its way': 'Davetiniz yolda',
    'Your organization can add vehicles once 2earl approves it.':
      '2earl onayladıktan sonra kurumunuz araç ekleyebilir.',
    'Your organization isn’t on Emanet yet? <0>Ask for an invitation</0>.':
      'Kurumunuz henüz Emanet’te değil mi? <0>Davet isteyin</0>.',
    'Your work email': 'İş e-postanız',
    'Write your organization’s name.': 'Kurumunuzun adını yazın.',
    'Write your full name.': 'Adınızı ve soyadınızı yazın.',
    'Write a valid email address.': 'Geçerli bir e-posta adresi yazın.',
    'Write the phone number with digits only, for example +90 212 555 00 00.':
      'Telefon numarasını yalnızca rakamlarla yazın, örneğin +90 212 555 00 00.',
    'Choose how many vehicles, or leave it empty.': 'Araç sayısını seçin ya da boş bırakın.',
    'You have already sent a request. 2earl’s team will answer it by email.':
      'Zaten bir istek gönderdiniz. 2earl ekibi e-postayla yanıtlayacak.',
    'You have sent three requests in the last 30 days. Try again later.':
      'Son 30 günde üç istek gönderdiniz. Daha sonra yeniden deneyin.',
    'The request couldn’t be sent. Try again.': 'İstek gönderilemedi. Yeniden deneyin.',
    'Attach at most three files.': 'En çok üç dosya ekleyin.',
    'A file is larger than 10 MB.': 'Bir dosya 10 MB’tan büyük.',
    'Attach photos (JPEG, PNG, WebP, HEIC) or PDF files only.':
      'Yalnızca fotoğraf (JPEG, PNG, WebP, HEIC) ya da PDF dosyası ekleyin.',
    'A file couldn’t be read. Choose it again.': 'Bir dosya okunamadı. Yeniden seçin.',
    'This file doesn’t exist.': 'Bu dosya yok.',
    'Photos or PDF files (optional)': 'Fotoğraf ya da PDF dosyaları (isteğe bağlı)',
    'Up to three files, 10 MB each: a screenshot, a document, an export. Never a password or an API key.':
      'En çok üç dosya, her biri 10 MB: ekran görüntüsü, belge, dışa aktarım. Asla parola ya da API anahtarı eklemeyin.',
    'Download this list (CSV)': 'Bu listeyi indir (CSV)',
    Breadcrumb: 'Sayfa yolu',
    'Where this case is': 'Bu dosya hangi aşamada',
    '2earl checks the vehicle': '2earl aracı kontrol eder',
    'Agents are looking': 'Görevliler arıyor',
    'Keep it running': 'Aramayı sürdürün',
    'Agents look for this vehicle until <0/>. Confirm that the seizure order still stands to keep it searchable.':
      'Görevliler bu aracı <0/> tarihine kadar arar. Aranmaya devam etmesi için yakalama şerhinin sürdüğünü onaylayın.',
    'Withdraw this case': 'Bu dosyayı geri çek',
    'When the debt is paid, restructured or the order is lifted, withdraw the case at once: agents stop looking. This can’t be undone; to search again, send the case again.':
      'Borç ödendiğinde, yapılandırıldığında ya da şerh kaldırıldığında dosyayı hemen geri çekin: görevliler aramayı bırakır. Bu geri alınamaz; yeniden aratmak için dosyayı yeniden gönderin.',
    'Most recently changed first.': 'En son değişen en üstte.',
    'Plate, chassis number or your reference': 'Plaka, şasi numarası ya da sizin referansınız',
    'Find a case: plate, chassis number or your reference':
      'Dosya bulun: plaka, şasi numarası ya da sizin referansınız',
    Find: 'Bul',
    Clear: 'Temizle',
    'No case matches. Check the plate or the reference; the search looks for an exact match.':
      'Eşleşen dosya yok. Plakayı ya da referansı kontrol edin; arama tam eşleşme arar.',
    'No cases with this status.': 'Bu durumda dosya yok.',
    Today: 'Bugün',
    Tomorrow: 'Yarın',
    'In <0/> days': '<0/> gün içinde',
    '<0/> Download all invoices (CSV)': '<0/> Tüm faturaları indir (CSV)',
    'Download all invoices (CSV)': 'Tüm faturaları indir (CSV)',
    '{0} open': '{0} açık',
    'Vehicles invoiced': 'Faturalanan araç',
    '<0/> Download the vehicles (CSV)': '<0/> Araçları indir (CSV)',
    'A case or a vehicle': 'Bir dosya ya da araç',
    'An invoice': 'Bir fatura',
    'The API or webhooks': 'API ya da webhook’lar',
    'Our account or team': 'Hesabımız ya da ekibimiz',
    'Something else': 'Başka bir konu',
    'Ask 2earl about a case, an invoice or the integration. We answer here and email whoever asked.':
      '2earl’e bir dosya, fatura ya da entegrasyonla ilgili soru sorun. Yanıtı burada veririz ve soran kişiye e-postayla haber veririz.',
    '2earl answered your message': '2earl mesajınızı yanıtladı',
    'Read the answer': 'Yanıtı okuyun',
    'Ask about this case': 'Bu dosya hakkında soru sor',
    'Ask about this invoice': 'Bu fatura hakkında soru sor',
    'Give your message a title of at least 3 characters.':
      'Mesajınıza en az 3 karakterlik bir başlık verin.',
    'Write your message first.': 'Önce mesajınızı yazın.',
    'Choose what your message is about.': 'Mesajınızın konusunu seçin.',
    'You have five open messages. Wait for an answer or close one first.':
      'Beş açık mesajınız var. Bir yanıt bekleyin ya da birini kapatın.',
    'This message was closed a while ago. Write a new one.':
      'Bu mesaj bir süre önce kapandı. Yeni bir mesaj yazın.',
    'Sent. We answer here and email you when we do.':
      'Gönderildi. Yanıtı burada veririz ve e-postayla haber veririz.',
    'Sent.': 'Gönderildi.',
    'Closed.': 'Kapatıldı.',
    Message: 'Mesaj',
    Subject: 'Başlık',
    Send: 'Gönder',
    Support: 'Destek',
    'New message': 'Yeni mesaj',
    'No messages yet.': 'Henüz mesaj yok.',
    'Never write a password or an API key in a message.':
      'Mesaja parola ya da API anahtarı yazmayın.',
    'This page lists what is invoiced. The official invoice is the e-invoice (e-Fatura) sent to your accounting. If it has not reached you, ask us.':
      'Bu sayfa faturalanan kalemleri listeler. Resmî fatura, muhasebenize gönderilen e-faturadır (e-Fatura). Size ulaşmadıysa bize sorun.',
    'To keep a copy, use your browser’s Print and choose Save as PDF.':
      'Kopyasını saklamak için tarayıcınızın Yazdır seçeneğinde PDF olarak kaydet’i seçin.',
    'What is it about?': 'Konu nedir?',
    '2earl answered': '2earl yanıtladı',
    Solved: 'Çözüldü',
    'Your team': 'Ekibiniz',
    'Your reply': 'Yanıtınız',
    'Write again to reopen this': 'Yeniden açmak için yazın',
    'Close this message, it is solved': 'Bu mesajı kapat, çözüldü',
    'This message doesn’t exist.': 'Bu mesaj yok.',
    About: 'Konu',
    // Titles
    '{0} · Emanet Kurumsal': '{0} · Emanet Kurumsal',
    'Vehicle recovery for creditors': 'Alacaklılar için araç bulma',
    Organizations: 'Kuruluşlar',
    Case: 'Dosya',
    API: 'API',

    // Layout
    Sections: 'Bölümler',
    Overview: 'Genel bakış',
    Cases: 'Dosyalar',
    'Add a vehicle': 'Araç ekle',
    'Upload CSV': 'CSV yükle',
    'API keys': 'API anahtarları',
    Webhooks: 'Webhook’lar',
    'Switch organization': 'Kuruluş değiştir',
    'Sign in': 'Giriş yap',
    'Sign out': 'Çıkış yap',
    'Emanet is a private service of 2earl, not a public authority.':
      'Emanet, 2earl’ün özel bir hizmetidir; kamu kurumu değildir.',
    Privacy: 'Gizlilik',
    Terms: 'Koşullar',
    Language: 'Dil',
    'Back to the start': 'Başa dön',

    // Start
    'Find vehicles that carry your seizure orders.': 'Yakalama şerhi koyduğunuz araçları bulun.',
    'Add the vehicles your enforcement files allow you to take. Verified field agents look for them, report them to the police, and follow them to a custodian car park. You see each step, and you pay only for vehicles that reach custody.':
      'İcra dosyalarınızın el koymanıza izin verdiği araçları ekleyin. Kimliği doğrulanmış saha görevlileri araçları arar, polise bildirir ve yediemin otoparkına kadar takip eder. Her adımı görürsünüz; yalnızca yediemine ulaşan araçlar için ödersiniz.',
    'Sign in with 2earl': '2earl ile giriş yap',
    'Upload by form, CSV or API. Get notified by webhook.':
      'Form, CSV veya API ile yükleyin. Webhook ile haber alın.',
    'Agents never see a debtor’s name or debt.':
      'Görevliler borçlunun adını veya borcunu hiçbir zaman görmez.',
    'Access only for organizations set up by 2earl.':
      'Yalnızca 2earl’ün tanımladığı kuruluşlar erişebilir.',

    // Organizations
    'No organization yet': 'Henüz kuruluş yok',
    'Your account isn’t part of an organization that uses Emanet. Ask your organization’s administrator for an invitation, or write to iletisim@emanet.dev.':
      'Hesabınız Emanet kullanan bir kuruluşa bağlı değil. Kuruluşunuzun yöneticisinden davet isteyin ya da iletisim@emanet.dev adresine yazın.',
    'Choose an organization': 'Bir kuruluş seçin',
    'Not active yet': 'Henüz etkin değil',
    'Emanet isn’t turned on yet': 'Emanet henüz açılmadı',
    'Emanet is paused for this organization': 'Emanet bu kuruluş için durduruldu',
    'This organization is set up, but 2earl hasn’t turned Emanet on for it in your 2earl account yet. It happens once the agreement is in place; write to iletisim@emanet.dev if it takes long.':
      'Bu kuruluş kuruldu, ancak 2earl henüz 2earl hesabınızda bu kuruluş için Emanet’i açmadı. Sözleşme yapıldığında açılır; uzun sürerse iletisim@emanet.dev adresine yazın.',
    '2earl has paused this organization’s use of Emanet. Write to iletisim@emanet.dev if you think that’s a mistake.':
      '2earl bu kuruluşun Emanet kullanımını durdurdu. Bunun bir hata olduğunu düşünüyorsanız iletisim@emanet.dev adresine yazın.',
    '2earl hasn’t activated this organization in Emanet yet.':
      '2earl bu kuruluşu Emanet’te henüz etkinleştirmedi.',
    'This organization doesn’t exist or you aren’t a member.':
      'Bu kuruluş yok ya da üyesi değilsiniz.',

    // Statuses
    Searching: 'Aranıyor',
    'Waiting for review': 'İncelemede',
    'In custody': 'Yedieminde',
    Withdrawn: 'Geri çekildi',
    Expired: 'Süresi doldu',

    // Overview and lists
    'Cases stay searchable for as long as you confirm them. Confirm them again, or send them again, before they expire.':
      'Dosyalar, siz onayladıkça aranmaya devam eder. Süreleri dolmadan yeniden onaylayın ya da yeniden gönderin.',
    'Recently changed': 'Son değişenler',
    'No cases here yet.': 'Burada henüz dosya yok.',
    Plate: 'Plaka',
    Vehicle: 'Araç',
    'Your reference': 'Referansınız',
    Status: 'Durum',
    Fee: 'Ücret',
    Expires: 'Süre sonu',
    All: 'Tümü',
    'Next page': 'Sonraki sayfa',

    // Case
    '2earl staff are checking this vehicle’s identity (chassis number or plate). Agents don’t see it until then.':
      '2earl ekibi bu aracın kimliğini (şasi numarası veya plaka) kontrol ediyor. O zamana kadar görevliler aracı görmez.',
    'Chassis number (VIN)': 'Şasi numarası (VIN)',
    'Year and colour': 'Yıl ve renk',
    'Enforcement office': 'İcra dairesi',
    'File number': 'Dosya numarası',
    'Seizure order date': 'Şerh tarihi',
    'Legal basis': 'Dayanak',
    'Pledge (rehin)': 'Rehin',
    'Attachment (haciz)': 'Haciz',
    'Last confirmed': 'Son onay',
    Closed: 'Kapanış',
    'Where to look': 'Nerede aranmalı',
    'No places. Agents can only look for this vehicle in traffic.':
      'Adres yok. Görevliler bu aracı yalnızca trafikte arayabilir.',
    Kind: 'Tür',
    Address: 'Adres',
    District: 'İlçe',
    City: 'İl',
    'Choose a province': 'İl seçin',
    'Each place needs an address.': 'Her yer için bir adres girin.',
    'The city must be one of Turkey’s 81 provinces.': 'İl, Türkiye’nin 81 ilinden biri olmalı.',
    'That district isn’t in the chosen province. Pick it from the list.':
      'Bu ilçe seçilen ilde değil. Listeden seçin.',
    Home: 'Ev',
    Work: 'İş',
    'Last seen': 'Son görüldüğü yer',
    Other: 'Diğer',
    Withdraw: 'Geri çek',
    'When the debt is paid, restructured or the order is lifted, withdraw the case at once: agents stop looking.':
      'Borç ödendiğinde, yapılandırıldığında ya da şerh kaldırıldığında dosyayı hemen geri çekin: görevliler aramayı bırakır.',
    Reason: 'Gerekçe',
    'Withdraw case': 'Dosyayı geri çek',
    'Confirm it is still enforceable': 'Hâlâ geçerli olduğunu onayla',
    'Saved.': 'Kaydedildi.',
    'Withdrawn. Agents no longer look for this vehicle.':
      'Geri çekildi. Görevliler artık bu aracı aramıyor.',
    'Confirmed. The case stays searchable for another period.':
      'Onaylandı. Dosya bir dönem daha aranmaya devam edecek.',
    'Not withdrawn': 'Geri çekilmedi',

    // Add a vehicle
    'Only vehicles with an active seizure order (yakalama şerhi) on your enforcement file. Sending the same reference again updates the case.':
      'Yalnızca icra dosyanızda geçerli yakalama şerhi bulunan araçlar. Aynı referansı yeniden göndermek dosyayı günceller.',
    'e.g. 34 ABC 123': 'ör. 34 ABC 123',
    '17 characters; without it, staff check the vehicle first':
      '17 karakter; girilmezse ekip aracı önce kontrol eder',
    Make: 'Marka',
    Model: 'Model',
    Year: 'Yıl',
    Colour: 'Renk',
    'Enforcement file': 'İcra dosyası',
    'unique in your organization': 'kuruluşunuzda benzersiz',
    'e.g. İstanbul 5. İcra Dairesi': 'ör. İstanbul 5. İcra Dairesi',
    'e.g. 2026/12345': 'ör. 2026/12345',
    'Agents see the street address only while they hold the vehicle, and never your customer’s name.':
      'Görevliler sokak adresini yalnızca aracı üstlendikleri süre boyunca görür; müşterinizin adını hiçbir zaman görmez.',
    'Add vehicle': 'Aracı ekle',
    Yes: 'Evet',
    No: 'Hayır',

    // Errors from the core
    'The plate isn’t a Turkish plate (e.g. 34 ABC 123).':
      'Plaka geçerli bir Türk plakası değil (ör. 34 ABC 123).',
    'The chassis number must be 17 letters and digits, without I, O or Q.':
      'Şasi numarası I, O ve Q içermeyen 17 harf ve rakamdan oluşmalı.',
    'Enter the make and model.': 'Marka ve modeli girin.',
    'The year isn’t valid.': 'Yıl geçerli değil.',
    'Enter the enforcement office and the file number.':
      'İcra dairesini ve dosya numarasını girin.',
    'The seizure order date isn’t valid.': 'Şerh tarihi geçerli değil.',
    'Each place needs an address, a district and a city.':
      'Her yer için adres, ilçe ve il gerekli.',
    'Enter your reference.': 'Referansınızı girin.',
    'You already have an open case for this vehicle under another reference.':
      'Bu araç için başka bir referansla açık bir dosyanız zaten var.',
    'This case is closed.': 'Bu dosya kapandı.',
    'This reference was created with another chassis number.':
      'Bu referans başka bir şasi numarasıyla oluşturulmuş.',
    'Someone changed this vehicle at the same moment. Send it again.':
      'Bu araç aynı anda değiştirildi. Yeniden gönderin.',
    'Your organization has no price list yet. Ask 2earl to set it up.':
      'Kuruluşunuzun henüz fiyat listesi yok. 2earl’den tanımlamasını isteyin.',
    'Your organization isn’t active in Emanet.': 'Kuruluşunuz Emanet’te etkin değil.',
    'A field has a value that isn’t allowed.': 'Bir alanın değeri izin verilenlerden değil.',
    'A field isn’t known for your organization.': 'Bir alan kuruluşunuz için tanımlı değil.',
    'That didn’t work.': 'Bu işlem yapılamadı.',
    'A field has a value that isn’t allowed. ({0})':
      'Bir alanın değeri izin verilenlerden değil. ({0})',
    'A field isn’t known for your organization. ({0})':
      'Bir alan kuruluşunuz için tanımlı değil. ({0})',

    // Upload
    'One row per place; rows with the same reference are one case. Column names in English or Turkish, separated by semicolons or commas, saved as UTF-8. Dates as 2026-10-01 or 01.10.2026.':
      'Her yer bir satır; aynı referanslı satırlar tek dosyadır. Sütun adları İngilizce veya Türkçe, noktalı virgül ya da virgülle ayrılmış, UTF-8 olarak kaydedilmiş olmalı. Tarihler 2026-10-01 veya 01.10.2026 biçiminde.',
    'Download the template': 'Şablonu indir',
    'Imported <0/> cases.': '<0/> dosya içe aktarıldı.',
    'Not imported': 'İçe aktarılamayanlar',
    Reference: 'Referans',
    Problem: 'Sorun',
    'Problems in the file': 'Dosyadaki sorunlar',
    'Fix these and upload again. Nothing was imported.':
      'Bunları düzeltip yeniden yükleyin. Hiçbir şey içe aktarılmadı.',
    Row: 'Satır',
    'The file is ready: <0/> cases.': 'Dosya hazır: <0/> kayıt.',
    Import: 'İçe aktar',
    'Check a file': 'Dosya kontrol et',
    'CSV file': 'CSV dosyası',
    'Check file': 'Dosyayı kontrol et',
    'Choose a CSV file.': 'Bir CSV dosyası seçin.',
    'The file is larger than 2 MB. Split it.': 'Dosya 2 MB’tan büyük. Bölün.',
    'This upload expired. Check the file again.':
      'Bu yüklemenin süresi doldu. Dosyayı yeniden kontrol edin.',
    'The file is not UTF-8. In Excel, save it as “CSV UTF-8”.':
      'Dosya UTF-8 değil. Excel’de “CSV UTF-8” olarak kaydedin.',
    'The file has no rows below the header.': 'Dosyada başlığın altında satır yok.',
    'At most {0} rows per file.': 'Bir dosyada en fazla {0} satır olabilir.',
    'At most {0} cases per file.': 'Bir dosyada en fazla {0} dosya kaydı olabilir.',
    'Unknown column “{0}” (column {1}).': 'Bilinmeyen sütun “{0}” ({1}. sütun).',
    '“{0}” is not a valid {1}.': '“{0}”, {1} için geçerli bir değer değil.',
    'The reference (external_ref) is empty.': 'Referans (external_ref) boş.',
    '“{0}” is not a kind of place.': '“{0}” geçerli bir yer türü değil.',
    'Latitude and longitude must be numbers.': 'Enlem ve boylam sayı olmalı.',
    'Reference {0} has two different plates.': '{0} referansında iki farklı plaka var.',
    '“{0}” is not a date.': '“{0}” bir tarih değil.',
    'The legal basis must be rehin or haciz.': 'Dayanak rehin veya haciz olmalı.',
    '“{0}” is not a year.': '“{0}” bir yıl değil.',

    // API keys
    'A key acts for the whole organization. Keep it in your systems’ secret store; it is shown only once.':
      'Bir anahtar tüm kuruluş adına işlem yapar. Sistemlerinizin gizli bilgi deposunda saklayın; yalnızca bir kez gösterilir.',
    'Copy the key now. It won’t be shown again.':
      'Anahtarı şimdi kopyalayın. Bir daha gösterilmeyecek.',
    Name: 'Ad',
    Key: 'Anahtar',
    Permissions: 'İzinler',
    'Last used': 'Son kullanım',
    Revoked: 'İptal edildi',
    Revoke: 'İptal et',
    'No API keys yet.': 'Henüz API anahtarı yok.',
    'New key': 'Yeni anahtar',
    'Core banking export': 'Ana bankacılık aktarımı',
    'After 90 days': '90 gün sonra',
    'After a year': 'Bir yıl sonra',
    Never: 'Hiçbir zaman',
    'Create key': 'Anahtar oluştur',
    'Creating a key needs a recent second factor. <0>Verify it now</0>.':
      'Anahtar oluşturmak için yakın zamanda ikinci adım doğrulaması gerekir. <0>Şimdi doğrulayın</0>.',
    'How to use it: <0>API reference</0>.': 'Nasıl kullanılır: <0>API başvurusu</0>.',
    'Give the key a name of up to 60 characters.': 'Anahtara en fazla 60 karakterlik bir ad verin.',
    'Choose at least one permission.': 'En az bir izin seçin.',
    'A key expires after 1 to 730 days, or never.':
      'Bir anahtarın süresi 1 ile 730 gün arasında dolar ya da hiç dolmaz.',
    'This organization has 25 keys. Revoke one first.':
      'Bu kuruluşun 25 anahtarı var. Önce birini iptal edin.',

    // Webhooks
    'We call your address when a vehicle reaches custody, a case expires, 2earl rejects a case it couldn’t identify, or an invoice is issued. Each call is signed: check the <0/> header with the secret.':
      'Bir araç yedieminde teslim alındığında, bir dosyanın süresi dolduğunda, 2earl kimliğini doğrulayamadığı bir dosyayı reddettiğinde ya da fatura kesildiğinde adresinizi çağırırız. Her çağrı imzalıdır: <0/> başlığını gizli anahtarla doğrulayın.',
    'Copy the signing secret now. It won’t be shown again.':
      'İmza anahtarını şimdi kopyalayın. Bir daha gösterilmeyecek.',
    Events: 'Olaylar',
    State: 'Durum',
    On: 'Açık',
    'Switched off after repeated failures': 'Tekrarlanan hatalar nedeniyle kapatıldı',
    'Switch on': 'Aç',
    Delete: 'Sil',
    'No webhooks yet.': 'Henüz webhook yok.',
    'New webhook': 'Yeni webhook',
    'Add webhook': 'Webhook ekle',
    'Adding a webhook needs a recent second factor. <0>Verify it now</0>.':
      'Webhook eklemek için yakın zamanda ikinci adım doğrulaması gerekir. <0>Şimdi doğrulayın</0>.',
    'Recent deliveries': 'Son gönderimler',
    'Nothing sent yet.': 'Henüz bir şey gönderilmedi.',
    Time: 'Zaman',
    Event: 'Olay',
    Result: 'Sonuç',
    Delivered: 'Teslim edildi',
    'Gave up': 'Vazgeçildi',
    Retrying: 'Yeniden deneniyor',
    'Enter a full https:// address.': 'Tam bir https:// adresi girin.',
    'The address must use https://.': 'Adres https:// kullanmalı.',
    'The address must not contain a user name or password.':
      'Adres kullanıcı adı veya parola içermemeli.',
    'Use the standard https port.': 'Standart https bağlantı noktasını kullanın.',
    'Use a public host name, not an IP address or a local name.':
      'IP adresi veya yerel ad değil, herkese açık bir alan adı kullanın.',
    'The address is too long.': 'Adres çok uzun.',
    'Choose at least one event.': 'En az bir olay seçin.',
    'This organization has as many webhooks as it may. Delete one first.':
      'Bu kurum izin verilen sayıda webhook’a ulaştı. Önce birini silin.',
    'This organization has 5 webhooks. Delete one first.':
      'Bu kuruluşun 5 webhook’u var. Önce birini silin.',

    // API documentation
    'JSON over HTTPS, one organization per key. Create keys under API keys (owners and admins).':
      'HTTPS üzerinden JSON; her anahtar tek bir kuruluş içindir. Anahtarları API anahtarları bölümünde oluşturun (sahipler ve yöneticiler).',
    Authentication: 'Kimlik doğrulama',
    'Send the key as a Bearer token: <0/>. Limit: 300 requests a minute per key.':
      'Anahtarı Bearer belirteci olarak gönderin: <0/>. Sınır: anahtar başına dakikada 300 istek.',
    Endpoints: 'Uç noktalar',
    Request: 'İstek',
    Permission: 'İzin',
    'What it does': 'Ne yapar',
    'Your custom fields': 'Size özel alanlar',
    'Add a case, or update the one with the same external_ref':
      'Dosya ekler ya da aynı external_ref ile olanı günceller',
    'List your cases': 'Dosyalarınızı listeler',
    'One case': 'Tek bir dosya',
    'Confirm cases are still enforceable': 'Dosyaların hâlâ geçerli olduğunu onaylar',
    'Withdraw a case': 'Bir dosyayı geri çeker',
    'Events, oldest first, if you poll instead of using webhooks':
      'Webhook yerine sorgulama yapıyorsanız olaylar, en eskiden başlayarak',
    'A case': 'Bir dosya',
    Errors: 'Hatalar',
    'Errors are <0/> with status 400, 401, 403, 404, 409 (duplicate_case, case_closed, vin_mismatch, conflict_retry, delivery_in_review), 422 (invalid input) or 429.':
      'Hatalar <0/> biçimindedir; durum kodu 400, 401, 403, 404, 409 (duplicate_case, case_closed, vin_mismatch, conflict_retry, delivery_in_review), 422 (geçersiz girdi) veya 429 olur.',
    'Webhook signatures': 'Webhook imzaları',
    'Each call carries <0/>, where the hex is HMAC-SHA256 of <1/> with the webhook’s secret. Refuse calls more than five minutes old, and use <2/> to ignore repeats.':
      'Her çağrı <0/> başlığını taşır; buradaki onaltılık değer, webhook’un gizli anahtarıyla <1/> üzerinden hesaplanan HMAC-SHA256’dır. Beş dakikadan eski çağrıları reddedin, tekrarları ayıklamak için <2/> başlığını kullanın.',

    // Many cases at once
    'Confirm or withdraw many': 'Toplu teyit veya geri çekme',
    'Confirm or withdraw many cases': 'Birden çok dosyayı teyit edin veya geri çekin',
    'Give the references of the cases, one per line or as a CSV file. You see what was found before anything changes.':
      'Dosyaların referanslarını her satıra bir tane yazın ya da CSV dosyası olarak verin. Hiçbir şey değişmeden önce neyin bulunduğunu görürsünüz.',
    'What to do': 'Ne yapılacak',
    'Confirm: the seizure orders still stand, keep agents looking':
      'Teyit: haciz kararları hâlâ geçerli, görevliler aramayı sürdürsün',
    'Withdraw: agents stop looking; this can’t be undone':
      'Geri çek: görevliler aramayı bırakır; bu geri alınamaz',
    '(when withdrawing; the same for every case)': '(geri çekerken; her dosya için aynı)',
    'Debt paid': 'Borç ödendi',
    'References, one per line': 'Referanslar, her satıra bir tane',
    'Or a CSV file': 'Ya da bir CSV dosyası',
    'Choose a CSV file': 'CSV dosyası seçin',
    'A column named external_ref, referans or your_reference, or the references in the first column. At most 2,000.':
      'external_ref, referans ya da your_reference adlı bir sütun veya ilk sütunda referanslar. En fazla 2.000.',
    'Check the references': 'Referansları kontrol et',
    'Give a reason for withdrawing.': 'Geri çekme nedenini yazın.',
    'Paste at least one reference, or choose a file.':
      'En az bir referans yapıştırın ya da bir dosya seçin.',
    'To confirm': 'Teyit edilecek',
    'To withdraw': 'Geri çekilecek',
    'Already closed': 'Zaten kapalı',
    'No case of yours has these references. Check them for typos.':
      'Bu referanslarla size ait dosya yok. Yazım hatası olup olmadığına bakın.',
    'Delivered, withdrawn or expired: nothing to do.':
      'Teslim edilmiş, geri çekilmiş ya da süresi dolmuş: yapılacak bir şey yok.',
    'Agents stop looking for these vehicles at once. This can’t be undone; to search again, send a case again.':
      'Görevliler bu araçları aramayı hemen bırakır. Bu geri alınamaz; yeniden aratmak için dosyayı yeniden gönderin.',
    'Agents keep looking for these vehicles for another period.':
      'Görevliler bu araçları bir dönem daha aramayı sürdürür.',
    'Reason: <0/>': 'Neden: <0/>',
    'Withdraw these cases': 'Bu dosyaları geri çek',
    'Confirm these cases': 'Bu dosyaları teyit et',
    'Start again': 'Baştan başla',
    'Nothing to do with these references. <0/>': 'Bu referanslarla yapılacak bir şey yok. <0/>',
    'At most <0/> cases are withdrawn at once. Withdraw these, then check the same list again for the other <1/>.':
      'Tek seferde en fazla <0/> dosya geri çekilir. Bunları geri çekin, sonra kalan <1/> dosya için aynı listeyi yeniden kontrol edin.',
    'Cases withdrawn: <0/>': 'Geri çekilen dosya: <0/>',
    'Cases confirmed: <0/>': 'Teyit edilen dosya: <0/>',
    'Not done': 'Yapılamayanlar',
    Why: 'Neden',
    'Back to cases': 'Dosyalara dön',
    'Do more': 'Devam et',
    'and <0/> more': 've <0/> tane daha',
    'Expiring this week': 'Bu hafta süresi dolacaklar',
    'This week': 'Bu hafta',
    'No open case runs out within a week.': 'Bir hafta içinde süresi dolacak açık dosya yok.',
    'Open cases whose confirmation runs out within seven days. Agents stop looking for a vehicle when it does; confirm the ones whose seizure order still stands.':
      'Teyit süresi yedi gün içinde dolacak açık dosyalar. Süre dolunca görevliler aracı aramayı bırakır; haciz kararı hâlâ geçerli olanları teyit edin.',

    // Problems
    'Not found': 'Bulunamadı',
    'This page doesn’t exist.': 'Bu sayfa yok.',
    'This case doesn’t exist.': 'Bu dosya yok.',
    'That page doesn’t exist.': 'O sayfa yok.',
    'Not allowed': 'İzin verilmiyor',
    'Your role in this organization doesn’t allow this.':
      'Bu kuruluştaki rolünüz buna izin vermiyor.',
    'This form must be sent from Emanet Kurumsal.':
      'Bu form Emanet Kurumsal üzerinden gönderilmeli.',
    'Too many attempts': 'Çok fazla deneme',
    'Wait a minute and try again.': 'Bir dakika bekleyip yeniden deneyin.',
    'Not signed in': 'Giriş yapılmadı',
    'Sign-in was cancelled or not allowed.': 'Giriş iptal edildi ya da izin verilmedi.',
    'Sign-in didn’t complete. Start again.': 'Giriş tamamlanmadı. Yeniden başlayın.',

    // Joining Emanet (onboarding)
    'Joining Emanet': 'Emanet’e katılım',
    Invitation: 'Davet',
    '<0/> is invited to Emanet': '<0/> Emanet’e davet edildi',
    '2earl invites you to set up <0/> on Emanet. It takes four steps: your organization, the company’s details, a few documents, and the agreement. 2earl then checks everything and activates your account.':
      '2earl sizi <0/> için Emanet hesabını kurmaya davet ediyor. Dört adım var: kuruluşunuz, şirket bilgileri, birkaç belge ve sözleşme. Ardından 2earl her şeyi kontrol edip hesabınızı etkinleştirir.',
    Invited: 'Davet edilen',
    'Link valid until': 'Bağlantının son geçerlilik tarihi',
    'Sign in, or create your 2earl account, with the address the invitation went to: <0/>.':
      'Davetin gönderildiği adresle giriş yapın veya 2earl hesabı oluşturun: <0/>.',
    'You’re signed in with an account that doesn’t use <0/>. Sign out and sign in with that address, or add it to your account at login.2earl.com.':
      '<0/> adresini kullanmayan bir hesapla giriş yaptınız. Çıkış yapıp o adresle giriş yapın veya adresi login.2earl.com’da hesabınıza ekleyin.',
    Start: 'Başla',
    'Another account has already started this invitation. Ask the person who did to finish it, or write to iletisim@emanet.dev.':
      'Bu daveti başka bir hesap başlattı. Başlatan kişiden tamamlamasını isteyin veya iletisim@emanet.dev adresine yazın.',
    Company: 'Şirket',
    Organization: 'Kuruluş',
    'Company details': 'Şirket bilgileri',
    Documents: 'Belgeler',
    Agreement: 'Sözleşme',
    Done: 'Tamam',
    'To do': 'Yapılacak',
    '2earl asked for a change: <0/>': '2earl bir düzeltme istedi: <0/>',
    'You accepted the agreement on <0/>. 2earl is checking your details and documents and will email you when <1/> is active.':
      'Sözleşmeyi <0/> tarihinde onayladınız. 2earl bilgilerinizi ve belgelerinizi inceliyor; <1/> etkinleştiğinde size e-posta gönderecek.',
    '<0/> is active.': '<0/> etkin.',
    'Go to <0/>': '<0/> sayfasına git',
    '2earl couldn’t approve this application: <0/>': '2earl bu başvuruyu onaylayamadı: <0/>',
    '2earl cancelled this invitation.': '2earl bu daveti iptal etti.',
    'This invitation has expired. Ask 2earl for a new link at iletisim@emanet.dev.':
      'Bu davetin süresi doldu. iletisim@emanet.dev adresinden 2earl’den yeni bir bağlantı isteyin.',
    Continue: 'Devam et',
    'Download the accepted agreement': 'Onaylanan sözleşmeyi indir',
    'Complete the steps by <0/>.': 'Adımları <0/> tarihine kadar tamamlayın.',
    'Thank you. 2earl has been told.': 'Teşekkürler. 2earl’e bildirildi.',
    'Use an organization you already manage': 'Yönettiğiniz bir kuruluşu kullanın',
    'Use this organization': 'Bu kuruluşu kullan',
    'Your organization': 'Kuruluşunuz',
    'Your colleagues sign in to Emanet as members of the company’s 2earl organization. You’ll be its owner and can invite them, give roles and require two-step sign-in, at login.2earl.com.':
      'İş arkadaşlarınız Emanet’e şirketin 2earl kuruluşunun üyeleri olarak giriş yapar. Kuruluşun sahibi siz olursunuz; login.2earl.com’da onları davet edebilir, rol verebilir ve iki adımlı girişi zorunlu kılabilirsiniz.',
    'Linked: <0/>': 'Bağlandı: <0/>',
    'An organization is linked.': 'Bir kuruluş bağlandı.',
    'Create the company’s organization': 'Şirketin kuruluşunu oluşturun',
    'Organization name': 'Kuruluş adı',
    'Create organization': 'Kuruluş oluştur',
    'As on your trade registry and tax records. They go into the agreement and onto 2earl’s invoices.':
      'Ticaret sicili ve vergi kayıtlarınızdaki gibi. Bu bilgiler sözleşmeye ve 2earl’ün faturalarına girer.',
    'Back to overview': 'Başvuru özetine dön',
    'Onboarding steps': 'Başvuru adımları',
    'These details can no longer be edited.': 'Bu bilgiler artık düzenlenemez.',
    'Trade registry, tax identity, and official address.':
      'Ticaret sicili, vergi kimliği ve resmî adres.',
    Optional: 'İsteğe bağlı',
    'Legal name': 'Ticaret unvanı',
    'e.g. Örnek Bankası A.Ş.': 'ör. Örnek Bankası A.Ş.',
    'Tax number (VKN)': 'Vergi kimlik numarası (VKN)',
    '10 digits, or 11 for a sole proprietor': '10 hane; şahıs şirketi için 11 hane',
    'Tax office': 'Vergi dairesi',
    'e.g. Büyük Mükellefler': 'ör. Büyük Mükellefler',
    'MERSİS number': 'MERSİS numarası',
    '16 digits': '16 hane',
    optional: 'isteğe bağlı',
    'KEP address': 'KEP adresi',
    'For formal notices': 'Resmî bildirimler için',
    'optional; for formal notices': 'isteğe bağlı; resmî bildirimler için',
    'Registered address': 'Kayıtlı adres',
    'The company is registered for e-invoice (e-Fatura)': 'Şirket e-Fatura mükellefidir',
    '2earl issues e-Fatura when registered, otherwise e-Arşiv.':
      'Kayıtlıysa e-Fatura, değilse e-Arşiv fatura düzenlenir.',
    'Who signs': 'İmza yetkilisi',
    'The authorised signatory named on the signature circular.':
      'İmza sirkülerinde yer alan imza yetkilisi.',
    'Full name': 'Adı soyadı',
    'as on the signature circular': 'imza sirkülerindeki gibi',
    Title: 'Unvanı',
    'e.g. Deputy General Manager': 'ör. Genel Müdür Yardımcısı',
    Contacts: 'İletişim',
    'Where 2earl sends invoices and day-to-day operational notices.':
      '2earl’ün faturaları ve günlük operasyon bildirimlerini göndereceği kişiler.',
    'Invoices to': 'Fatura adresi',
    'Operations contact': 'Operasyon sorumlusu',
    'Operations email': 'Operasyon e-postası',
    'Operations phone': 'Operasyon telefonu',
    'Save and continue': 'Kaydet ve devam et',
    '2earl needs the signature circular (imza sirküleri) of the person who signs and the company’s tax certificate (vergi levhası). Add the Trade Registry Gazette if the signatory’s authority is there. PDF, JPEG or PNG, up to 10 MB each.':
      '2earl’ün imza yetkilisinin imza sirkülerine ve şirketin vergi levhasına ihtiyacı var. İmza yetkisi Ticaret Sicili Gazetesi’nde yer alıyorsa onu da ekleyin. PDF, JPEG veya PNG; her biri en fazla 10 MB.',
    'Still needed:': 'Eksik olanlar:',
    Document: 'Belge',
    File: 'Dosya',
    Added: 'Eklenme',
    'No documents yet.': 'Henüz belge yok.',
    Upload: 'Yükle',
    'Continue to the agreement': 'Sözleşmeye geç',
    'Signature circular': 'İmza sirküleri',
    'Tax certificate': 'Vergi levhası',
    'Trade Registry Gazette': 'Ticaret Sicili Gazetesi',
    'Wet-signed agreement': 'Islak imzalı sözleşme',
    'Other document': 'Diğer belge',
    'In progress': 'Devam ediyor',
    'Waiting for 2earl': '2earl’ün onayı bekleniyor',
    Active: 'Etkin',
    'Not approved': 'Onaylanmadı',
    Cancelled: 'İptal edildi',
    'Your fees (Annex 2)': 'Ücretleriniz (Ek-2)',
    'Any vehicle': 'Tüm araçlar',
    'Charged only for vehicles delivered to a custodian car park, plus VAT.':
      'Yalnızca yediemin otoparkına teslim edilen araçlar için, KDV hariç ücretlendirilir.',
    'Version <0/> · SHA-256 <1/>. The agreement is in Turkish, the language that governs it.':
      'Sürüm <0/> · SHA-256 <1/>. Sözleşme, bağlayıcı dili olan Türkçedir.',
    'Your full name': 'Adınız soyadınız',
    'Your title': 'Unvanınız',
    'I am authorised to bind <0/>, as shown by the signature circular I uploaded.':
      'Yüklediğim imza sirkülerinde görüldüğü üzere <0/> adına bağlayıcı işlem yapmaya yetkiliyim.',
    'I have read the agreement and its annexes and accept them for the company.':
      'Sözleşmeyi ve eklerini okudum; şirket adına kabul ediyorum.',
    'Accept the agreement': 'Sözleşmeyi onayla',
    'To accept, confirm it’s you with your second sign-in step.':
      'Onaylamak için ikinci giriş adımıyla kimliğinizi doğrulayın.',
    'Confirm and continue': 'Doğrula ve devam et',
    'The Emanet service agreement': 'Emanet Hizmet Sözleşmesi',
    'Link your organization and give the company’s details first: the agreement is written with them.':
      'Önce kuruluşunuzu bağlayın ve şirket bilgilerini girin: sözleşme bu bilgilerle hazırlanır.',
    'Accepted by <0/> (<1/>) on <2/>.': '<2/> tarihinde <0/> (<1/>) tarafından onaylandı.',
    'Read it through, with the fees in Annex 2. Accepting here is a binding electronic acceptance; 2earl keeps the exact text, your name, title, time and IP address. If the company also wants a wet-signed copy, download the text, sign it and upload it as a document.':
      'Ek-2’deki ücretlerle birlikte baştan sona okuyun. Buradaki onay bağlayıcı bir elektronik kabuldür; 2earl metnin aynısını, adınızı, unvanınızı, zamanı ve IP adresinizi saklar. Şirket ayrıca ıslak imzalı bir nüsha isterse metni indirip imzalayın ve belge olarak yükleyin.',
    'This invitation link doesn’t work. It may have been replaced by a newer one; use the link in the latest email from 2earl.':
      'Bu davet bağlantısı çalışmıyor. Yerine daha yeni bir bağlantı gönderilmiş olabilir; 2earl’den gelen son e-postadaki bağlantıyı kullanın.',
    'Another account has already started this invitation.': 'Bu daveti başka bir hesap başlattı.',
    'This step can’t be changed any more.': 'Bu adım artık değiştirilemez.',
    'Choose an organization.': 'Bir kuruluş seçin.',
    'That organization is already used by another company’s application.':
      'Bu kuruluş başka bir şirketin başvurusunda kullanılıyor.',
    'That organization already uses Emanet.': 'Bu kuruluş zaten Emanet’i kullanıyor.',
    'A field isn’t valid. Check it and try again.':
      'Bir alan geçersiz. Kontrol edip yeniden deneyin.',
    'Enter a name for the organization.': 'Kuruluş için bir ad girin.',
    'Your account is in as many organizations as it can be. Leave one at login.2earl.com.':
      'Hesabınız olabileceği en fazla sayıda kuruluşta. login.2earl.com’da birinden ayrılın.',
    'Your account doesn’t use the address the invitation went to.':
      'Hesabınız davetin gönderildiği adresi kullanmıyor.',
    'This invitation can’t create an organization. Write to iletisim@emanet.dev.':
      'Bu davetle kuruluş oluşturulamıyor. iletisim@emanet.dev adresine yazın.',
    'Your account isn’t active.': 'Hesabınız etkin değil.',
    'Give the company’s details first.': 'Önce şirket bilgilerini girin.',
    'Link your organization first.': 'Önce kuruluşunuzu bağlayın.',
    'The agreement changed since you opened it (for example, the details were edited). Read it again and accept.':
      'Sözleşme siz açtıktan sonra değişti (örneğin bilgiler düzenlendi). Yeniden okuyup onaylayın.',
    'Confirm that you may bind the company.':
      'Şirket adına bağlayıcı işlem yapmaya yetkili olduğunuzu onaylayın.',
    'Enter your full name and title.': 'Adınızı soyadınızı ve unvanınızı girin.',
    'That’s as many documents as an application can have.':
      'Bir başvuruya eklenebilecek en fazla belge sayısına ulaşıldı.',
    'Upload a PDF, JPEG or PNG.': 'PDF, JPEG veya PNG yükleyin.',
    'The file is larger than 10 MB.': 'Dosya 10 MB’tan büyük.',
    'Choose a file.': 'Bir dosya seçin.',
    'Enter the company’s legal name.': 'Şirketin ticaret unvanını girin.',
    'Enter the registered address.': 'Kayıtlı adresi girin.',
    'Enter the tax office.': 'Vergi dairesini girin.',
    'The tax number has 10 digits (11 for a person).':
      'Vergi kimlik numarası 10 hanelidir (şahıslar için 11).',
    'The MERSİS number has 16 digits.': 'MERSİS numarası 16 hanelidir.',
    'The KEP address isn’t an email address.': 'KEP adresi geçerli bir e-posta adresi değil.',
    'Enter the signatory’s first and last name.': 'İmza yetkilisinin adını ve soyadını girin.',
    'Enter the signatory’s title.': 'İmza yetkilisinin unvanını girin.',
    'The invoice address isn’t an email address.':
      'Fatura adresi geçerli bir e-posta adresi değil.',
    'Enter the operations contact’s name.': 'Operasyon sorumlusunun adını girin.',
    'The operations email isn’t an email address.':
      'Operasyon e-postası geçerli bir e-posta adresi değil.',
    'Enter a phone number with its area code.': 'Alan koduyla birlikte bir telefon numarası girin.',
    'That didn’t work. Try again.': 'Bu işlem olmadı. Yeniden deneyin.',
    'This application doesn’t exist.': 'Bu başvuru yok.',
    'There is no text yet.': 'Henüz metin yok.',
    '2earl is completing its own details in the agreement. You can read it now and accept it once that’s done, usually within a working day.':
      '2earl sözleşmedeki kendi bilgilerini tamamlıyor. Sözleşmeyi şimdi okuyabilir, bu işlem bitince (genellikle bir iş günü içinde) onaylayabilirsiniz.',
    '2earl is completing its own details in the agreement. Try again shortly.':
      '2earl sözleşmedeki kendi bilgilerini tamamlıyor. Kısa süre sonra yeniden deneyin.',

    // Timelines, custody documents, invoices, reports
    'What happened': 'Neler oldu',
    Changed: 'Değiştirildi',
    'Vehicle checked by 2earl': 'Araç 2earl tarafından doğrulandı',
    'Not accepted by 2earl': '2earl tarafından kabul edilmedi',
    'Custody documents': 'Teslim belgeleri',
    'Accepted by 2earl when it confirmed the delivery. Each file’s SHA-256 lets you check that it hasn’t changed since.':
      '2earl teslimi onaylarken kabul etti. Her dosyanın SHA-256 özetiyle, o zamandan beri değişmediğini kontrol edebilirsiniz.',
    Taken: 'Çekilme',
    'SHA-256': 'SHA-256',
    'Custodian’s receipt': 'Yediemin teslim tutanağı',
    'Tow report': 'Çekici tutanağı',
    'Police report': 'Kolluk tutanağı',
    'Vehicle at the custodian': 'Araç yediemin otoparkında',
    'Where it was found': 'Bulunduğu yer',
    Invoices: 'Faturalar',
    Reports: 'Raporlar',
    'To pay': 'Ödenecek',
    Paid: 'Ödendi',
    'One invoice per period for the vehicles that reached custody, due within 15 days. The e-invoice itself comes through the e-Fatura system.':
      'Yediemine ulaşan araçlar için dönem başına bir fatura düzenlenir; 15 gün içinde ödenir. E-faturanın kendisi e-Fatura sistemi üzerinden gelir.',
    'Open: <0/>': 'Açık: <0/>',
    Issued: 'Düzenlenme',
    Number: 'Numara',
    Vehicles: 'Araçlar',
    Net: 'Net',
    VAT: 'KDV',
    Total: 'Toplam',
    'No invoices yet. You pay only for vehicles that reach custody.':
      'Henüz fatura yok. Yalnızca yediemine ulaşan araçlar için ödeme yaparsınız.',
    'All invoices': 'Tüm faturalar',
    'Invoice of <0/>': '<0/> tarihli fatura',
    'Not issued by e-Fatura yet': 'Henüz e-Fatura ile düzenlenmedi',
    Invoice: 'Fatura',
    'Open cases': 'Açık dosyalar',
    'In custody, last 12 months': 'Son 12 ayda yedieminde',
    'Recovery rate': 'Bulunma oranı',
    'Recovery rate: vehicles in custody out of all cases closed in the last 12 months (in custody, withdrawn or expired). Cost per vehicle: the fees before VAT divided by the vehicles that reached custody; you pay nothing for the others.':
      'Bulunma oranı: son 12 ayda kapanan tüm dosyalar (yedieminde, geri çekilmiş veya süresi dolmuş) içinde yediemine ulaşanların oranı. Araç başına maliyet: KDV hariç ücretlerin yediemine ulaşan araç sayısına bölümü; diğerleri için bir şey ödemezsiniz.',
    'Cost per vehicle in custody': 'Yediemindeki araç başına maliyet',
    'Per vehicle': 'Araç başına',
    'By month': 'Aylara göre',
    Month: 'Ay',
    'Days to custody': 'Yediemine kadar gün',
    Fees: 'Ücretler',
    'Download CSV': 'CSV indir',
    'Nothing in the last 12 months yet.': 'Son 12 ayda henüz bir şey yok.',
    'By city': 'Şehirlere göre',
    Open: 'Açık',
    'No places given yet.': 'Henüz yer bilgisi verilmedi.',
    'This document doesn’t exist.': 'Bu belge yok.',
    'This invoice doesn’t exist.': 'Bu fatura yok.',
    'A case’s states and times': 'Bir dosyanın durumları ve zamanları',
    'Your invoices': 'Faturalarınız',
    'An invoice with its cases': 'Dosyalarıyla birlikte bir fatura',

    // emanet.dev, the overview
    Contact: 'İletişim',
    Cookies: 'Çerezler',
    Integrations: 'Entegrasyon',
    'New to Emanet? <0>See how it works</0>, or write to <1>iletisim@emanet.dev</1>.':
      'Emanet’i yeni mi tanıyorsunuz? <0>Nasıl çalıştığına bakın</0> ya da <1>iletisim@emanet.dev</1> adresine yazın.',
    'See how it works': 'Nasıl çalıştığına bakın',
    'Privacy notice': 'Gizlilik',
    'Skip to content': 'İçeriğe geç',
    'Terms of use': 'Kullanım şartları',
    'format: 2026/12345': 'biçim: 2026/12345',
    'Expiring within three days': 'Üç gün içinde süresi dolacaklar',
    'Agents stop looking when a case expires. Confirm the ones whose seizure order still stands.':
      'Süresi dolan dosyada saha görevlileri aramayı bırakır. Yakalama şerhi hâlâ geçerli olanları onaylayın.',
    Choose: 'Seç',
    'Confirm the chosen cases': 'Seçilen dosyaları onayla',
    'No vehicles yet': 'Henüz araç yok',
    'Add your first vehicle with the form, upload a CSV file, or connect your systems with the <0>API</0>.':
      'İlk aracınızı formla ekleyin, bir CSV dosyası yükleyin ya da sistemlerinizi <0>API</0> ile bağlayın.',
    'Confirmed one case.': 'Bir dosya onaylandı.',
    'Confirmed {0} cases.': '{0} dosya onaylandı.',
    'Not confirmed': 'Onaylanmadı',
    'This vehicle has been reported as delivered to a custodian car park, and 2earl is checking it. The case can’t be changed or withdrawn until that is decided.':
      'Bu aracın yediemin otoparkına teslim edildiği bildirildi ve 2earl bildirimi inceliyor. Karar verilene kadar dosya değiştirilemez veya geri çekilemez.',
    'In the last {0} days, 3 in 4 questions got a first answer within an hour.':
      'Son {0} günde soruların 4’te 3’ü bir saat içinde ilk yanıtını aldı.',
    'In the last {0} days, 3 in 4 questions got a first answer within {1} hours.':
      'Son {0} günde soruların 4’te 3’ü {1} saat içinde ilk yanıtını aldı.',
    'In the last {0} days, 3 in 4 questions got a first answer within {1} days.':
      'Son {0} günde soruların 4’te 3’ü {1} gün içinde ilk yanıtını aldı.',
    'Something went wrong': 'Bir sorun oluştu',
    'That didn’t work, and 2earl has been told. Try again in a moment.':
      'İşlem tamamlanamadı; 2earl’e bildirildi. Biraz sonra yeniden deneyin.',
    'API documentation': 'API belgeleri',
    'Ask 2earl about this case': 'Bu dosyayı 2earl’e sorun',
    Auditor: 'Denetçi',
    'Cases by status': 'Duruma göre dosyalar',
    'Find a case': 'Dosya bul',
    Help: 'Yardım',
    'Many cases at once': 'Tek seferde çok dosya',
    Member: 'Üye',
    Menu: 'Menü',
    Money: 'Para',
    'Nothing expires in the next three days.': 'Önümüzdeki üç günde süresi dolan dosya yok.',
    'One case, with the form': 'Formla tek dosya',
    Owner: 'Sahip',
    'Plate, chassis number or reference': 'Plaka, şasi numarası ya da referans',
    'See all cases': 'Tüm dosyalar',
    'Send vehicles': 'Araç gönderin',
    'Straight from your systems': 'Doğrudan sistemlerinizden',
    'Vehicle and enforcement file': 'Araç ve icra dosyası',
    'Confirm the cases whose seizure order still stands: they stay searchable for another period.':
      'Yakalama şerhi hâlâ geçerli olan dosyaları onaylayın; bir dönem daha aramada kalırlar.',
    'Thank you. It helps us answer better.': 'Teşekkürler. Daha iyi yanıt vermemize yardım eder.',
    'Did our answer help?': 'Yanıtımız işe yaradı mı?',
    'You said it helped.': 'İşe yaradığını söylediniz.',
    'You said it didn’t help. Write below what is still missing.':
      'İşe yaramadığını söylediniz. Eksik kalanı aşağıya yazın.',
    'Yes, it helped': 'Evet, işe yaradı',
    Copy: 'Kopyala',
    'Creditor portal': 'Kurumsal portal',
    'Form, CSV or API': 'Form, CSV veya API',
    'Zero debtor exposure': 'Borçlu bilgisi paylaşılmaz',
    'Outcome-based billing': 'Sonuç odaklı ücretlendirme',
    'You pay only for vehicles confirmed in a custodian car park.':
      'Yalnızca yediemine teslimi doğrulanan araçlar için ödeme yaparsınız.',
    'Sign in to your organization': 'Kurumunuza giriş yapın',
    'Single sign-on with 2earl · Two-factor authentication supported':
      '2earl ile tek oturum açma · İki adımlı doğrulama desteklenir',
    'New organization?': 'Yeni kurum musunuz?',
    'Pick the organization you want to work in.': 'Çalışmak istediğiniz kurumu seçin.',
    'Show all cases': 'Tüm dosyaları göster',
    Print: 'Yazdır',
    Cancel: 'Vazgeç',
    'Plate, chassis number and registration details.': 'Plaka, şasi numarası ve ruhsat bilgileri.',
    'Your reference and the active seizure order.': 'Referansınız ve geçerli yakalama şerhi.',
    'Choose periodic confirmation or continuous search until withdrawn.':
      'Düzenli teyit ile veya geri çekilene kadar süresiz arama seçin.',
    'Until I stop confirming it': 'Onaylamayı bırakana kadar',
    'It expires unless confirmed every few days.': 'Birkaç günde bir onaylanmazsa süresi dolar.',
    'Agents look until I withdraw it.': 'Görevliler ben geri çekene kadar arar.',
    '24-hour withdrawal promise': '24 saat içinde geri çekme taahhüdü',
    'Ready to import': 'İçe aktarmaya hazır',
    'CSV format guide': 'CSV biçim kılavuzu',
    'Required columns': 'Zorunlu sütunlar',
    'Optional columns': 'İsteğe bağlı sütunlar',
    Delimiters: 'Ayırıcılar',
    'Semicolon (;), comma (,) or tab': 'Noktalı virgül (;), virgül (,) veya sekme',
    Limits: 'Sınırlar',
    '2 MB · 2,000 rows · 500 cases per file': '2 MB · 2.000 satır · dosya başına en çok 500 dosya',
    'Turkish column names (<0/>, <1/>, <2/>, <3/>, <4/>, <5/>, <6/>) work too.':
      'Türkçe sütun adları (<0/>, <1/>, <2/>, <3/>, <4/>, <5/>, <6/>) da geçerlidir.',
    'Active webhooks': 'Etkin webhook’lar',
    Summary: 'Özet',
    'Download the vehicles (CSV)': 'Araçları indir (CSV)',
    Messages: 'Mesajlar',
    'Uploaded documents': 'Yüklenen belgeler',
    'Upload a document': 'Belge yükle',
    'Download text': 'Metni indir',
  },
};
