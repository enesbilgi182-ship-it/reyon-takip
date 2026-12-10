REYON TAKİP - İlk sürüm (0.1)

Bu proje telefon ekranına uyumlu, çevrimdışı çalışabilen bir web uygulaması/PWA başlangıç sürümüdür.
Ürün ve reyon verileri IndexedDB ile cihazda saklanır. Ürün fotoğrafları da cihaz veritabanına kaydedilir.

ÖNEMLİ KURULUM:
1. Uygulamanın telefona kurulabilmesi ve çevrimdışı önbelleğin çalışması için dosyaların HTTPS destekli bir adreste yayınlanması gerekir.
2. Dosyaları GitHub Pages gibi HTTPS yayın yapan bir servise yükleyebilirsin. İlk yayınlama adımında internet gerekir.
3. Android Chrome'da siteyi açıp menüden "Ana ekrana ekle" veya "Uygulamayı yükle" seç.
4. İlk açılış ve dosyaların önbelleğe alınması tamamlandıktan sonra temel uygulama internet olmadan çalışır.

İLK SÜRÜMDE:
- Reyon oluşturma ve adını değiştirme
- Reyona istediğin kadar raf ekleme
- Rafe ürün ekleme, ürün fotoğrafı seçme
- Ürün kodu, barkod, raf kapasitesi ve anlık stok kaydı
- Sayım ile stok belirleme
- + / - ile stok artırma ve azaltma
- Kapasite - anlık stok hesabıyla otomatik ikmal listesi
- JSON yedek alma ve geri yükleme

NOTLAR:
- Barkod alanı şu an elle doldurulur; kamera ile barkod okuma sonraki geliştirme adımıdır.
- Ürünler ve fotoğraflar bu cihazın tarayıcı verilerinde saklanır. Tarayıcı verilerini temizlemek kayıtları silebilir; düzenli yedek alın.
- Bu sürüm ilk çalışan temel prototiptir. Gerçek kullanım öncesinde telefonda test edip eksikleri birlikte düzelteceğiz.

SÜRÜM 0.2 EKİ:
- Ürün penceresindeki "Başka rafa ekle" ile aynı ürün farklı raflara eklenebilir.
- Her raf yerleşiminin kapasitesi ve stoğu bağımsızdır.
- Ürün adı, kodu, barkodu veya fotoğrafı düzenlendiğinde aynı ürüne bağlı diğer raf kayıtlarının ortak bilgileri de güncellenir.
- Stok ve kapasite yalnızca seçilen raf yerleşimi için değişir.
