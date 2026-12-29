REYON TAKIP – v32 HERO DALGA HIZALAMA DUZELTMESI

Bu guncellemede ana ekrandaki market fotografi ve turuncu dalgali gecis saga tasindi. Yazi alani genisletilerek turuncu gecisin yazi uzerine gelmesi engellendi. Fotograf maskesi ile turuncu/beyaz dalga ayni SVG koordinatlarinda tutuldu; aradaki krem bosluk kapatildi.

ZIP icindeki 7 dosyanin tamamini GitHub Pages deposunun kok dizinine yukleyin. hero-market.png dosyasini da ayni dizinde tutun.

Mevcut IndexedDB veritabanina, urun/raf/reyon kayitlarina dokunulmamistir. APK'yi yeniden kurmak gerekmez. Yeni servis worker onbellegi v32 olarak guncellenmistir.


v37 - Depo stok işaretleme
- Ürünler listesindeki 'Depoda stok var' düğmesiyle işaret açılıp kapatılır.
- Aynı ürünün tüm raf yerleşimleri birlikte işaretlenir; raf stok adetleri değişmez.
- İşaret, ürün kartlarında belirgin çerçeveyle gösterilir.
- Depo stok bilgisi JSON yedeğine dahil edilir ve yedekten geri yüklenir.
- Çevrimdışı çalışma korunmuştur.


Sürüm 38 düzeltmesi: Ürünler listesindeki “Depoda stok var” düğmesine basıldığında ürün detay penceresinin açılmasına neden olan tıklama olayı çakışması giderildi. Düğme artık yalnızca depo stok işaretini açar/kapatır.
