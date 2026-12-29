const DB_NAME="reyon-takip-db", DB_VERSION=2;
let db,currentAisleId=null;
const $=s=>document.querySelector(s), uid=()=>crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random();
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB_NAME,DB_VERSION);r.onupgradeneeded=()=>{const d=r.result;["aisles","shelves","products","expiryRecords"].forEach(n=>{if(!d.objectStoreNames.contains(n))d.createObjectStore(n,{keyPath:"id"})})};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function all(n){return new Promise((res,rej)=>{const r=db.transaction(n).objectStore(n).getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function put(n,o){return new Promise((res,rej)=>{const t=db.transaction(n,"readwrite");t.objectStore(n).put(o);t.oncomplete=()=>res();t.onerror=()=>rej(t.error)})}
function del(n,id){return new Promise((res,rej)=>{const t=db.transaction(n,"readwrite");t.objectStore(n).delete(id);t.oncomplete=()=>res();t.onerror=()=>rej(t.error)})}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function toast(m){const e=$("#toast");e.textContent=m;e.classList.add("show");setTimeout(()=>e.classList.remove("show"),2300)}
let viewHistory=[];
let modalHistoryActive=false;
let suppressNextPopState=false;
function closeModalForNavigation(){
  if(!modalHistoryActive){hideModalVisual();return;}
  modalHistoryActive=false;
  hideModalVisual();
  suppressNextPopState=true;
  history.back();
}
function showView(id, options={}){
  const current=document.querySelector('.view.active')?.id || 'dashboard';
  if(options.record!==false && id!==current){viewHistory.push(current);history.pushState({reyonView:id},'',`#${id}`)}
  document.querySelectorAll('.view').forEach(v=>v.classList.toggle('active',v.id===id));
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active',b.dataset.view===id));
  if(id==='dashboard')renderDashboard();if(id==='restockView')renderRestock();if(id==='productsView')renderProducts();if(id==='aisleView')renderAisle();if(id==='expiryView')renderExpiryView();
}
history.replaceState({reyonView:'dashboard'},'',location.pathname+location.search+'#dashboard');
window.addEventListener('popstate',()=>{
  if(suppressNextPopState){suppressNextPopState=false;return;}
  if(modalHistoryActive){
    modalHistoryActive=false;
    hideModalVisual();
    return;
  }
  const previous=viewHistory.pop();
  if(previous){showView(previous,{record:false})}
  else{history.pushState({reyonView:'dashboard'},'',location.pathname+location.search+'#dashboard');if(!document.querySelector('.view.active')||document.querySelector('.view.active').id!=='dashboard')showView('dashboard',{record:false});else toast('Önceki uygulama ekranı bulunmuyor.')}
});
function modal(t,h){
  if(typeof updateBottomNavSpace === "function") updateBottomNavSpace();
  if(!modalHistoryActive){
    history.pushState({reyonView:document.querySelector('.view.active')?.id||'dashboard',reyonModal:true},'',location.href);
    modalHistoryActive=true;
  }
  $("#modalTitle").textContent=t;$("#modalBody").innerHTML=h;$("#modalBackdrop").hidden=false;
  requestAnimationFrame(()=>{ if(typeof updateBottomNavSpace === "function") updateBottomNavSpace(); });
}
let scanStream=null,scanTimer=null,scanDetector=null;
function stopScanner(){if(scanTimer)clearTimeout(scanTimer);scanTimer=null;if(scanStream){scanStream.getTracks().forEach(t=>t.stop());scanStream=null}scanDetector=null;const v=$("#barcodeVideo");if(v)v.srcObject=null}
function hideModalVisual(){stopScanner();stopCountScanner();$("#modalBackdrop").hidden=true;$("#modalBody").innerHTML=""}
function closeModal(){
  const shouldGoBack=modalHistoryActive;
  hideModalVisual();
  if(shouldGoBack)history.back();
}
function imgTag(p){return p.photo?`<img src="${p.photo}" alt="${esc(p.name)}">`:`<div class="product-placeholder">▧</div>`}
function uniqueProductKey(p){
  const barcode=String(p.barcode||"").trim().replace(/\s+/g,"");
  const code=String(p.code||"").trim().toLocaleLowerCase("tr");
  const family=String(p.familyId||"").trim();
  const name=String(p.name||"").trim().toLocaleLowerCase("tr");
  if(barcode)return "barcode:"+barcode;
  if(code)return "code:"+code;
  if(family)return "family:"+family;
  if(name)return "name:"+name;
  return "id:"+p.id;
}
async function renderDashboard(){const [a,s,p,expiryRecords]=await Promise.all([all("aisles"),all("shelves"),all("products"),all("expiryRecords")]);const expStats=expiryRecords.map(x=>expiryStatus(x.expiryDate));const expPast=expStats.filter(x=>x.days<=0).length,expSoon=expStats.filter(x=>x.days>0&&x.days<=30).length;const alertEl=$("#expiryDashboardAlert");if(alertEl){alertEl.hidden=expiryRecords.length===0;alertEl.innerHTML=expiryRecords.length?`<button class="expiry-alert-button" data-view="expiryView"><span>◷ SKT Takibi</span><strong>${expPast} geçmiş / bugün • ${expSoon} yaklaşan</strong><b>Görüntüle ›</b></button>`:""}$("#totalProducts").textContent=new Set(p.map(uniqueProductKey)).size;const low=p.filter(x=>x.stock<x.capacity);$("#lowProducts").textContent=low.length;$("#totalNeed").textContent=low.reduce((n,x)=>n+Math.max(0,x.capacity-x.stock),0);$("#aisleList").innerHTML=a.length?a.map(x=>{const ss=s.filter(y=>y.aisleId===x.id);return `<article class="aisle-card" role="button" tabindex="0" data-open-aisle="${x.id}" aria-label="${esc(x.name)} reyonunu aç"><div><h3>${esc(x.name)}</h3><p>${ss.length} raf • ${p.filter(z=>ss.some(q=>q.id===z.shelfId)).length} ürün</p></div><span class="aisle-open-hint" aria-hidden="true">›</span></article>`}).join(""):`<div class="empty">Henüz reyon eklenmedi. Başlamak için reyon ekle.</div>`}
async function renderAisle(){const [a,s,p]=await Promise.all([all("aisles"),all("shelves"),all("products")]);const aisle=a.find(x=>x.id===currentAisleId);if(!aisle){showView("dashboard");return}$("#aisleTitle").textContent=aisle.name;const ss=s.filter(x=>x.aisleId===aisle.id).sort((x,y)=>x.order-y.order);$("#shelfList").innerHTML=ss.length?ss.map(sh=>{const pp=p.filter(x=>x.shelfId===sh.id).sort((x,y)=>(x.position??0)-(y.position??0));return `<section class="shelf"><div class="shelf-label"><span>${esc(sh.name)}</span><div class="inline"><button class="ghost" data-edit-shelf="${sh.id}">Düzenle</button><button class="ghost danger-text" data-delete-shelf="${sh.id}">Sil</button><button class="secondary" data-add-shelf-product="${sh.id}">+ Ürün</button></div></div><p class="shelf-hint">Ürünleri yana kaydır. Sıralamak için kartların altındaki okları kullan.</p><div class="products-on-shelf" data-shelf-products="${sh.id}">${pp.map(pr=>`<div class="product-slot" data-product-slot="${pr.id}"><button class="product-tile ${pr.depotStock?"depot-stock":""}" data-product="${pr.id}">${imgTag(pr)}<strong>${esc(pr.name)}</strong><small>${pr.stock}/${pr.capacity} adet</small></button><div class="position-controls" aria-label="Ürün sırası"><button type="button" class="position-btn" data-move-product="${pr.id}" data-direction="-1" aria-label="Sola taşı">←</button><button type="button" class="position-btn" data-move-product="${pr.id}" data-direction="1" aria-label="Sağa taşı">→</button></div></div>`).join("")||'<p class="muted">Bu rafta ürün yok.</p>'}</div></section>`}).join(""):`<div class="empty">Bu reyonda henüz raf yok.</div>`}
function openAisle(id){currentAisleId=id;showView("aisleView");renderAisle()}
function addAisle(){modal("Reyon ekle",`<form id="aisleForm"><div class="field"><label>Reyon adı</label><input name="name" required placeholder="Örn. İçecek Reyonu"></div><button class="primary full">Reyonu oluştur</button></form>`);$("#aisleForm").onsubmit=async e=>{e.preventDefault();await put("aisles",{id:uid(),name:e.target.name.value.trim()});closeModal();renderDashboard();toast("Reyon oluşturuldu")}}
async function renameAisle(id){const a=(await all('aisles')).find(x=>x.id===id);if(!a)return;modal('Reyon adını düzenle',`<form id="renameAisleForm"><div class="field"><label>Reyon adı</label><input name="name" required value="${esc(a.name)}"></div><button class="primary full">Kaydet</button></form>`);$('#renameAisleForm').onsubmit=async e=>{e.preventDefault();a.name=e.target.name.value.trim();await put('aisles',a);closeModal();renderDashboard();if(currentAisleId===id)renderAisle();toast('Reyon adı güncellendi')}}
async function deleteAisle(id){const [a,s,p]=await Promise.all([all('aisles'),all('shelves'),all('products')]);const aisle=a.find(x=>x.id===id);if(!aisle)return;const shelfIds=s.filter(x=>x.aisleId===id).map(x=>x.id);const count=p.filter(x=>shelfIds.includes(x.shelfId)).length;if(!confirm(`“${aisle.name}” reyonu, içindeki ${shelfIds.length} raf ve ${count} ürün kaydıyla birlikte silinsin mi? Bu işlem geri alınamaz.`))return;for(const x of p.filter(x=>shelfIds.includes(x.shelfId)))await del('products',x.id);for(const x of s.filter(x=>x.aisleId===id))await del('shelves',x.id);await del('aisles',id);if(currentAisleId===id){currentAisleId=null;showView('dashboard')}renderDashboard();toast('Reyon silindi')}
async function renameShelf(id){const sh=(await all('shelves')).find(x=>x.id===id);if(!sh)return;modal('Raf adını düzenle',`<form id="renameShelfForm"><div class="field"><label>Raf adı / numarası</label><input name="name" required value="${esc(sh.name)}"></div><button class="primary full">Kaydet</button></form>`);$('#renameShelfForm').onsubmit=async e=>{e.preventDefault();sh.name=e.target.name.value.trim();await put('shelves',sh);closeModal();renderAisle();renderDashboard();renderRestock();toast('Raf adı güncellendi')}}
async function deleteShelf(id){const sh=(await all('shelves')).find(x=>x.id===id);if(!sh)return;const products=(await all('products')).filter(x=>x.shelfId===id);if(!confirm(`“${sh.name}” rafı ve içindeki ${products.length} ürün kaydı silinsin mi? Bu işlem geri alınamaz.`))return;for(const x of products)await del('products',x.id);await del('shelves',id);await renderAisle();renderDashboard();renderRestock();renderProducts();toast('Raf silindi')}
async function copyProductToShelf(p){const [shelves,aisles,products]=await Promise.all([all('shelves'),all('aisles'),all('products')]);const targets=shelves.filter(x=>x.id!==p.shelfId);if(!targets.length){toast('Kopyalamak için başka bir raf oluştur.');return}modal('Ürünü başka rafa kopyala',`<p class="muted">Ürün mevcut rafında kalacak. Yeni rafta bağımsız stok ve kapasite kaydı oluşturulacak.</p><form id="copyProductForm"><div class="field"><label>Hedef raf</label><select name="shelfId" required>${targets.map(x=>`<option value="${x.id}">${esc(aisles.find(a=>a.id===x.aisleId)?.name||'Reyon')} • ${esc(x.name)}</option>`).join('')}</select></div><button class="primary full">Kopyayı oluştur</button></form>`);$('#copyProductForm').onsubmit=async e=>{e.preventDefault();const shelfId=e.target.shelfId.value;const familyId=p.familyId||p.id;if(!p.familyId){p.familyId=familyId;await put('products',p)}const copy={...p,id:uid(),shelfId,position:products.filter(x=>x.shelfId===shelfId).length,familyId};await put('products',copy);closeModal();renderAisle();renderDashboard();renderProducts();renderRestock();toast('Ürün seçilen rafa kopyalandı')}}
async function addShelf(){const ss=await all("shelves");modal("Raf ekle",`<form id="shelfForm"><div class="field"><label>Raf adı / numarası</label><input name="name" required placeholder="Raf 1"></div><button class="primary full">Rafı ekle</button></form>`);$("#shelfForm").onsubmit=async e=>{e.preventDefault();await put("shelves",{id:uid(),aisleId:currentAisleId,name:e.target.name.value.trim(),order:ss.filter(x=>x.aisleId===currentAisleId).length});closeModal();renderAisle();toast("Raf eklendi")}}
async function productForm(shelfId=null,p=null){const [a,s]=await Promise.all([all("aisles"),all("shelves")]);modal(p?"Ürünü düzenle":"Ürün ekle",`<form id="productForm"><div class="field"><label>Ürün adı</label><input name="name" required value="${esc(p?.name||"")}"></div><div class="form-grid"><div class="field"><label>Ürün kodu</label><input name="code" value="${esc(p?.code||"")}"></div><div class="field"><label>Barkod</label><input name="barcode" value="${esc(p?.barcode||"")}" inputmode="numeric"><button type="button" class="secondary full" id="scanBarcodeBtn">▣ Barkod tara</button></div></div><div id="scannerArea" class="scanner-area" hidden><video id="barcodeVideo" playsinline muted></video><button type="button" class="ghost full" id="stopScanBtn">Taramayı durdur</button></div><div class="field"><label>Raf</label><select name="shelfId" required>${s.map(x=>`<option value="${x.id}" ${x.id===(shelfId||p?.shelfId)?"selected":""}>${esc(a.find(z=>z.id===x.aisleId)?.name||"Reyon")} • ${esc(x.name)}</option>`).join("")}</select></div><div class="form-grid"><div class="field"><label>Raf kapasitesi</label><input name="capacity" type="number" min="0" required value="${p?.capacity??0}"></div><div class="field"><label>Mevcut stok</label><input name="stock" type="number" min="0" required value="${p?.stock??0}"></div></div><div class="field"><label>Ürün fotoğrafı</label><input name="photo" type="file" accept="image/*"></div><button class="primary full">Kaydet</button></form>`);$("#scanBarcodeBtn").onclick=startProductScanner;$("#stopScanBtn").onclick=()=>{stopScanner();$("#scannerArea").hidden=true};$("#productForm").onsubmit=async e=>{e.preventDefault();const f=e.target,file=f.photo.files[0];let photo=p?.photo||"";if(file)photo=await new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(r.result);r.readAsDataURL(file)});const items=await all("products");const obj={id:p?.id||uid(),name:f.name.value.trim(),code:f.code.value.trim(),barcode:f.barcode.value.trim(),shelfId:f.shelfId.value,capacity:Number(f.capacity.value),stock:Number(f.stock.value),photo,position:p?.position??items.filter(x=>x.shelfId===f.shelfId.value).length};if(obj.capacity<0||obj.stock<0){toast("Negatif değer girilemez");return}await put("products",obj);closeModal();renderAisle();renderDashboard();renderProducts();toast("Ürün kaydedildi")}}
async function startProductScanner(){if(!navigator.mediaDevices?.getUserMedia||!("BarcodeDetector"in window)){toast("Kamera taraması desteklenmiyor; barkodu elle yaz.");return}try{const fm=await BarcodeDetector.getSupportedFormats();scanDetector=new BarcodeDetector({formats:fm.filter(x=>["ean_13","ean_8","upc_a","upc_e","code_128","code_39","itf"].includes(x))});$("#scannerArea").hidden=false;const v=$("#barcodeVideo");scanStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});v.srcObject=scanStream;await v.play();const run=async()=>{if(!scanStream)return;try{const r=await scanDetector.detect(v);if(r.length){$("#productForm").elements.barcode.value=r[0].rawValue;stopScanner();$("#scannerArea").hidden=true;toast("Barkod okundu");return}}catch{}scanTimer=setTimeout(run,250)};run()}catch{stopScanner();toast("Kamera izni verilemedi")}}
async function productGroupDetail(id){
  const allProducts=await all("products");
  const selected=allProducts.find(x=>x.id===id);
  if(!selected)return;
  const key=restockGroupKey(selected);
  const items=allProducts.filter(x=>restockGroupKey(x)===key);
  const [shelves,aisles]=await Promise.all([all("shelves"),all("aisles")]);
  const p=items[0];
  const locations=items.map(x=>{
    const sh=shelves.find(z=>z.id===x.shelfId);
    const ai=sh&&aisles.find(z=>z.id===sh.aisleId);
    return `<section class="detail-cell" style="grid-column:1/-1;text-align:left">
      <span>${esc(ai?.name||"Reyon")} / ${esc(sh?.name||"Raf")}</span>
      <strong>Stok ${Number(x.stock)} / Kapasite ${Number(x.capacity)}</strong>
    </section>`;
  }).join("");
  modal(p.name,`
    ${p.depotStock?'<div class="depot-status-note">✓ Depoda stok var</div>':""}
    ${p.photo?`<img class="detail-photo" src="${p.photo}" alt="${esc(p.name)}">`: ""}
    <div class="detail-grid">
      <div class="detail-cell"><span>Ürün kodu</span><strong>${esc(p.code||"—")}</strong></div>
      <div class="detail-cell"><span>Ürün barkodu</span><strong>${esc(p.barcode||"—")}</strong></div>
      
      ${locations}
    </div>
  `);
}
async function productDetail(id){const p=(await all("products")).find(x=>x.id===id);if(!p)return;const s=(await all("shelves")).find(x=>x.id===p.shelfId),a=s&&(await all("aisles")).find(x=>x.id===s.aisleId),need=Math.max(0,p.capacity-p.stock);modal(p.name,`${p.photo?`<img class="detail-photo" src="${p.photo}">`:""}<div class="detail-grid"><div class="detail-cell"><span>Ürün kodu</span><strong>${esc(p.code||"—")}</strong></div><div class="detail-cell"><span>Barkod</span><strong>${esc(p.barcode||"—")}</strong></div><div class="detail-cell"><span>Kapasite</span><strong>${p.capacity}</strong></div><div class="detail-cell"><span>Mevcut stok</span><strong>${p.stock}</strong></div><div class="detail-cell"><span>İkmal ihtiyacı</span><strong>${need}</strong></div><div class="detail-cell"><span>Konum</span><strong>${esc(a?.name||"")} / ${esc(s?.name||"")}</strong></div></div><div class="actions"><button class="secondary" id="countBtn">Sayım yap</button><button class="ghost" id="editProductBtn">Ürünü düzenle</button><button class="ghost" id="copyProductBtn">Başka rafa kopyala</button><button class="secondary" id="productExpiryBtn">SKT kayıtlarını gör</button><button class="ghost" id="deleteProductBtn">Bu raftan sil</button></div>`);$("#countBtn").onclick=()=>stockForm(p,"count");$("#editProductBtn").onclick=()=>productForm(null,p);$("#copyProductBtn").onclick=()=>copyProductToShelf(p);$("#productExpiryBtn").onclick=()=>openProductExpiry(p.id);$("#deleteProductBtn").onclick=async()=>{if(confirm("Bu raftaki ürün silinsin mi?")){await del("products",p.id);closeModal();renderAisle();renderDashboard();renderProducts()}}}
async function openProductExpiry(productId){
  const p=(await all("products")).find(x=>x.id===productId); if(!p)return;
  const sh=(await all("shelves")).find(x=>x.id===p.shelfId); const ai=sh&&(await all("aisles")).find(x=>x.id===sh.aisleId);
  modal("Ürünün SKT kayıtları",`<p class="muted">${esc(p.name)} • ${esc(ai?.name||"Reyon")} / ${esc(sh?.name||"Raf")}</p><div id="productExpiryList" class="stack"></div><button class="primary full" id="addExpiryForProduct">+ SKT ekle</button>`);
  const records=(await all("expiryRecords")).filter(x=>x.productId===p.id).sort((a,b)=>a.expiryDate.localeCompare(b.expiryDate));
  $("#productExpiryList").innerHTML=records.length?records.map(x=>`<div class="expiry-row ${expiryStatus(x.expiryDate).className}"><div><strong>${formatExpiryDate(x.expiryDate)}</strong><small>${expiryStatus(x.expiryDate).label}</small></div><div class="row-spacer"></div><button class="ghost" data-edit-expiry="${x.id}">Düzenle</button><button class="ghost danger-text" data-delete-expiry="${x.id}">Sil</button></div>`).join(""):'<div class="empty">Bu ürün için SKT kaydı yok.</div>';
  $("#addExpiryForProduct").onclick=()=>openExpiryForm(p.id);
}
function dateTodayISO(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`}
function daysUntilExpiry(iso){const [y,m,d]=iso.split("-").map(Number);const [ty,tm,td]=dateTodayISO().split("-").map(Number);return Math.round((Date.UTC(y,m-1,d)-Date.UTC(ty,tm-1,td))/86400000)}
function expiryStatus(iso){const n=daysUntilExpiry(iso);if(n<0)return {className:"expired",label:`${Math.abs(n)} gün geçmiş`,days:n};if(n===0)return {className:"expired",label:"Bugün son gün",days:n};if(n<=7)return {className:"soon-orange",label:`${n} gün kaldı`,days:n};if(n<=30)return {className:"soon-yellow",label:`${n} gün kaldı`,days:n};return {className:"safe",label:`${n} gün kaldı`,days:n}}
function formatExpiryDate(iso){const [y,m,d]=iso.split("-");return `${d}.${m}.${y}`}
async function openExpiryForm(productId=null,recordId=null,barcodeValue=""){
  const [products,shelves,aisles,records]=await Promise.all([all("products"),all("shelves"),all("aisles"),all("expiryRecords")]);
  const old=recordId?records.find(x=>x.id===recordId):null;
  const grouped=new Map();
  for(const p of products){const key=restockGroupKey(p);if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(p)}
  let selected=productId?products.find(x=>x.id===productId):null;
  if(old)selected=products.find(x=>x.id===old.productId)||null;
  if(barcodeValue){selected=products.find(x=>String(x.barcode||"").trim()===String(barcodeValue).trim())||null;if(!selected){toast("Bu barkod kayıtlı ürünlerde bulunamadı.");return}}
  if(!selected&&products.length===0){toast("Önce Ürünler bölümünden ürün eklemelisin.");return}
  const renderLocations=(id)=>{const base=products.find(p=>p.id===id);if(!base)return "";const placements=products.filter(x=>restockGroupKey(x)===restockGroupKey(base));return placements.map(p=>{const sh=shelves.find(x=>x.id===p.shelfId),ai=sh&&aisles.find(x=>x.id===sh.aisleId);return `<option value="${esc(p.id)}" ${old?.productId===p.id||(!old&&selected?.id===p.id)?"selected":""}>${esc(ai?.name||"Reyon")} / ${esc(sh?.name||"Raf")}</option>`}).join("")};
  const initialName=selected?`${selected.name}${selected.code?" • "+selected.code:""}${selected.barcode?" • "+selected.barcode:""}`:"";
  modal(old?"SKT kaydını düzenle":"SKT kaydı ekle",`<form id="expiryForm"><div class="field"><label>Ürün ara</label><input id="expiryProductSearch" type="search" autocomplete="off" placeholder="Ürün adı, ürün no veya barkod yaz..." value="${esc(initialName)}"><input type="hidden" name="product" id="expiryProduct" value="${esc(selected?.id||"")}"><div id="expiryProductResults" class="expiry-product-results" role="listbox"></div><small class="muted">Ürün adını, ürün numarasını veya barkodunu yazarak ara.</small></div><div class="field"><label>Ürünün bulunduğu reyon / raf</label><select name="placement" id="expiryPlacement" required><option value="">Önce ürün seç</option></select></div><div class="field"><label>Son kullanma tarihleri</label><div id="expiryDatesList" class="expiry-dates-list"><div class="expiry-date-entry"><input name="date" type="date" required min="2000-01-01" value="${esc(old?.expiryDate||"")}">${old?"":'<button type="button" class="ghost danger-text expiry-date-remove" aria-label="Tarihi kaldır" hidden>Sil</button>'}</div></div>${old?"":'<button type="button" class="secondary full expiry-add-date" id="addExpiryDate">＋ Bir SKT daha ekle</button>'}<small class="muted">Aynı ürün ve raf için birden fazla son kullanma tarihi girebilirsin.</small></div><button class="primary full">${old?"Değişiklikleri kaydet":"SKT kayıtlarını ekle"}</button></form>`);
  const searchEl=$("#expiryProductSearch"), hiddenEl=$("#expiryProduct"), resultsEl=$("#expiryProductResults"), placementEl=$("#expiryPlacement");
  const updatePlacements=()=>{placementEl.innerHTML=renderLocations(hiddenEl.value)||'<option value="">Önce ürün seç</option>';if(old&&old.productId)placementEl.value=old.productId};
  const showResults=(query)=>{const q=query.trim().toLocaleLowerCase("tr-TR");if(!q){resultsEl.innerHTML='<div class="expiry-search-empty">Ürün bulmak için yukarıya yazmaya başla.</div>';return}const matches=[...grouped.values()].map(items=>items[0]).filter(p=>!q||[p.name,p.code,p.barcode].some(v=>String(v||"").toLocaleLowerCase("tr-TR").includes(q))).slice(0,30);resultsEl.innerHTML=matches.length?matches.map(p=>`<button type="button" class="expiry-product-result" data-expiry-product="${esc(p.id)}"><strong>${esc(p.name)}</strong><small>${p.code?"Ürün no: "+esc(p.code):""}${p.code&&p.barcode?" • ":""}${p.barcode?"Barkod: "+esc(p.barcode):""}</small></button>`).join(""):'<div class="expiry-search-empty">Eşleşen ürün bulunamadı.</div>';};
  searchEl.addEventListener("input",()=>{hiddenEl.value="";placementEl.innerHTML='<option value="">Önce ürün seç</option>';showResults(searchEl.value)});
  resultsEl.addEventListener("click",e=>{const btn=e.target.closest("[data-expiry-product]");if(!btn)return;const p=products.find(x=>x.id===btn.dataset.expiryProduct);if(!p)return;selected=p;hiddenEl.value=p.id;searchEl.value=`${p.name}${p.code?" • "+p.code:""}${p.barcode?" • "+p.barcode:""}`;resultsEl.innerHTML=`<div class="expiry-search-selected">✓ ${esc(p.name)} seçildi</div>`;updatePlacements()});
  if(selected){hiddenEl.value=selected.id;showResults("");resultsEl.innerHTML=`<div class="expiry-search-selected">✓ ${esc(selected.name)} seçildi</div>`;updatePlacements()}else showResults("");
  if(old)placementEl.value=old.productId;
  const datesList=$("#expiryDatesList");
  if(!old){
    $("#addExpiryDate").onclick=()=>{const row=document.createElement("div");row.className="expiry-date-entry";row.innerHTML='<input name="date" type="date" required min="2000-01-01"><button type="button" class="ghost danger-text expiry-date-remove" aria-label="Tarihi kaldır">Sil</button>';datesList.appendChild(row);row.querySelector("input").focus();};
    datesList.addEventListener("click",e=>{const btn=e.target.closest(".expiry-date-remove");if(btn)btn.closest(".expiry-date-entry").remove()});
  }
  $("#expiryForm").onsubmit=async e=>{e.preventDefault();const f=e.target,p=products.find(x=>x.id===hiddenEl.value),placement=products.find(x=>x.id===f.placement.value),dateInputs=[...datesList.querySelectorAll('input[name="date"]')],dates=dateInputs.map(x=>x.value).filter(Boolean);if(!p||!placement||!dates.length||dates.length!==dateInputs.length){toast("Ürün, reyon/raf ve tüm SKT tarihlerini belirle.");return}const sh=shelves.find(x=>x.id===placement.shelfId),ai=sh&&aisles.find(x=>x.id===sh.aisleId);const base={productId:placement.id,productKey:restockGroupKey(placement),productName:placement.name,code:placement.code||"",barcode:placement.barcode||"",photo:placement.photo||"",shelfId:placement.shelfId,shelfName:sh?.name||"Raf",aisleId:ai?.id||"",aisleName:ai?.name||"Reyon",updatedAt:Date.now()};if(old){await put("expiryRecords",{...old,...base,expiryDate:dates[0]})}else{for(const date of dates)await put("expiryRecords",{...base,id:uid(),expiryDate:date})}closeModal();await renderExpiryView();toast(old?"SKT kaydı güncellendi":`${dates.length} SKT kaydı eklendi`)};
}
async function startExpiryBarcode(){if(!navigator.mediaDevices?.getUserMedia||!("BarcodeDetector" in window)){toast("Kamera taraması desteklenmiyor.");return}modal("Barkodla ürün seç",`<div class="field"><label>Barkod</label><input id="expiryBarcodeInput" inputmode="numeric" placeholder="Barkodu yaz veya okut"></div><button class="secondary full" id="expiryCameraStart">Kamerayı aç</button><div id="expiryScannerArea" class="scanner-area" hidden><video id="barcodeVideo" playsinline muted></video><button class="ghost full" id="stopScanBtn">Taramayı durdur</button></div><button class="primary full" id="expiryBarcodeFind">Ürünü bul</button>`);const find=()=>{const v=$("#expiryBarcodeInput").value.trim();if(!v){toast("Barkod gir.");return}stopScanner();openExpiryForm(null,null,v)};$("#expiryBarcodeFind").onclick=find;$("#expiryBarcodeInput").onkeydown=e=>{if(e.key==="Enter")find()};$("#expiryCameraStart").onclick=async()=>{try{const fm=await BarcodeDetector.getSupportedFormats();scanDetector=new BarcodeDetector({formats:fm.filter(x=>["ean_13","ean_8","upc_a","upc_e","code_128","code_39","itf"].includes(x))});$("#expiryScannerArea").hidden=false;const v=$("#barcodeVideo");scanStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});v.srcObject=scanStream;await v.play();const run=async()=>{if(!scanStream)return;try{const r=await scanDetector.detect(v);if(r.length){$("#expiryBarcodeInput").value=r[0].rawValue;stopScanner();$("#expiryScannerArea").hidden=true;toast("Barkod okundu");return}}catch{}scanTimer=setTimeout(run,250)};run()}catch{stopScanner();toast("Kamera açılamadı")}};$("#stopScanBtn").onclick=()=>{stopScanner();$("#expiryScannerArea").hidden=true};
}
let expiryFilter="all";
async function renderExpiryView(){const records=await all("expiryRecords");records.sort((a,b)=>a.expiryDate.localeCompare(b.expiryDate));const stats=records.map(x=>expiryStatus(x.expiryDate));const past=stats.filter(x=>x.days<=0).length,week=stats.filter(x=>x.days>0&&x.days<=7).length,month=stats.filter(x=>x.days>7&&x.days<=30).length;$("#expirySummary").innerHTML=`<article><small>Geçmiş / bugün</small><strong>${past}</strong></article><article><small>7 gün içinde</small><strong>${week}</strong></article><article><small>30 gün içinde</small><strong>${month}</strong></article>`;const filtered=records.filter(x=>{const d=expiryStatus(x.expiryDate).days;return expiryFilter==="all"||(expiryFilter==="past"&&d<=0)||(expiryFilter==="week"&&d>0&&d<=7)||(expiryFilter==="month"&&d>7&&d<=30)||(expiryFilter==="safe"&&d>30)});$("#expiryList").innerHTML=filtered.length?filtered.map(x=>{const st=expiryStatus(x.expiryDate);return `<article class="expiry-card ${st.className}"><div class="expiry-photo">${x.photo?`<img src="${x.photo}" alt="${esc(x.productName)}">`:'<span>▧</span>'}</div><div class="expiry-info"><strong>${esc(x.productName)}</strong><small>Ürün no: ${esc(x.code||"—")}</small><small>Barkod: ${esc(x.barcode||"—")}</small><small>${esc(x.aisleName)} / ${esc(x.shelfName)}</small><b>${formatExpiryDate(x.expiryDate)} • ${st.label}</b></div><div class="expiry-actions"><button class="ghost" data-edit-expiry="${x.id}">Düzenle</button><button class="ghost danger-text" data-delete-expiry="${x.id}">Sil</button></div></article>`}).join(""):'<div class="empty">Bu filtrede SKT kaydı yok.</div>';document.querySelectorAll("[data-expiry-filter]").forEach(b=>b.classList.toggle("active",b.dataset.expiryFilter===expiryFilter));}
async function deleteExpiry(id){if(!confirm("Bu SKT kaydı silinsin mi?"))return;await del("expiryRecords",id);await renderExpiryView();toast("SKT kaydı silindi")}
function stockForm(p,mode){modal(mode==="count"?"Sayım miktarı":"Stok düzelt",`<p class="muted">Mevcut stok: ${p.stock} • Kapasite: ${p.capacity}</p><form id="stockForm"><div class="field"><label>${mode==="count"?"Sayımda bulunan miktar":"Değişim (+ / −)"}</label><input name="value" type="number" ${mode==="count"?'min="0"':''} step="1" required></div><button class="primary full">Stoku kaydet</button></form>`);$("#stockForm").onsubmit=async e=>{e.preventDefault();const v=Number(e.target.value.value),n=mode==="count"?v:p.stock+v;if(!Number.isInteger(n)||n<0){toast("Geçerli stok miktarı gir.");return}p.stock=n;await put("products",p);closeModal();renderAisle();renderDashboard();toast("Stok güncellendi")}}
function restockGroupKey(p){
  const barcode=(p.barcode||"").trim();
  const code=(p.code||"").trim();
  const name=(p.name||"").trim().toLocaleLowerCase("tr");
  return barcode ? "barcode:"+barcode : code ? "code:"+code : "name:"+name;
}
async function renderRestock(){
  const [products,shelves,aisles]=await Promise.all([all("products"),all("shelves"),all("aisles")]);
  const groups=new Map();
  for(const p of products){
    const need=Math.max(0,Number(p.capacity)-Number(p.stock));
    if(!need)continue;
    const key=restockGroupKey(p);
    if(!groups.has(key))groups.set(key,{name:p.name,items:[],total:0});
    const g=groups.get(key);g.items.push({...p,need});g.total+=need;
  }
  const list=[...groups.values()].sort((a,b)=>b.total-a.total);
  const total=list.reduce((n,g)=>n+g.total,0);
  $("#restockCount").textContent=`${list.length} ürün • ${total} adet`;
  $("#restockList").innerHTML=list.length?list.map(g=>`
    <article class="restock-row" style="display:block" data-restock-detail="${esc(g.items[0].id)}">
      <div style="display:flex;align-items:center;gap:12px">
        ${imgTag(g.items[0])}
        <div><strong>${esc(g.name)}</strong><small>${g.items.length} raf kaydı</small></div>
        <div class="row-spacer"></div><b class="need-number">Toplam +${g.total}</b>
      </div>
      <div style="margin-top:10px;display:grid;gap:8px">
        ${g.items.map(x=>{
          const sh=shelves.find(z=>z.id===x.shelfId),ai=sh&&aisles.find(z=>z.id===sh.aisleId);
          return `<div style="display:flex;align-items:center;gap:8px;border-top:1px solid #edf1ee;padding-top:8px">
            <div style="flex:1"><strong>${esc(ai?.name||"")} / ${esc(sh?.name||"Raf")}</strong><small>Stok ${x.stock}/${x.capacity} • Eksik ${x.need}</small></div>
            <button class="secondary" type="button" data-restock-product="${x.id}">Rafa çıkar</button>
          </div>`;
        }).join("")}
      </div>
    </article>`).join(""):`<div class="empty">Harika! Şu anda ikmal ihtiyacı yok.</div>`;
}
async function replenishProduct(id){
  const p=(await all("products")).find(x=>x.id===id);
  if(!p)return;
  const need=Math.max(0,Number(p.capacity)-Number(p.stock));
  if(!need){toast("Bu rafta ikmal ihtiyacı yok.");await renderRestock();return;}
  const sh=(await all("shelves")).find(x=>x.id===p.shelfId);
  modal("Rafa ürün çıkar",`
    <p><strong>${esc(p.name)}</strong></p>
    <p class="muted">${esc(sh?.name||"Raf")} • Mevcut stok: ${p.stock} • Kapasite: ${p.capacity} • İhtiyaç: ${need}</p>
    <form id="replenishForm">
      <div class="field"><label>Rafa çıkarılan adet</label><input name="quantity" type="number" min="1" max="${need}" step="1" inputmode="numeric" required placeholder="En fazla ${need}"></div>
      <p class="muted">Bu miktar yalnızca seçilen rafın stoğuna eklenecek. Raf kapasitesi dolunca bu raf ikmal listesinden kalkacak.</p>
      <button class="primary full">Stoku güncelle</button>
    </form>`);
  $("#replenishForm").onsubmit=async e=>{
    e.preventDefault();
    const raw=e.target.elements.namedItem("quantity").value;
    const qty=Number(raw);
    const currentNeed=Math.max(0,Number(p.capacity)-Number(p.stock));
    if(raw===""||!Number.isInteger(qty)||qty<1){toast("Geçerli bir adet gir.");return;}
    if(qty>currentNeed){toast(`En fazla ${currentNeed} adet çıkarabilirsin.`);return;}
    p.stock=Number(p.stock)+qty;
    await put("products",p);
    closeModal();
    await Promise.all([renderRestock(),renderDashboard(),renderProducts()]);
    if($("#aisleView").classList.contains("active"))await renderAisle();
    toast(`${qty} adet rafa eklendi.`);
  };
}
async function toggleDepotStock(productId){
  const products=await all("products");
  const selected=products.find(x=>x.id===productId);
  if(!selected)return;
  const key=restockGroupKey(selected);
  const related=products.filter(x=>restockGroupKey(x)===key);
  const next=!related.some(x=>x.depotStock===true);
  for(const item of related){
    item.depotStock=next;
    await put("products",item);
  }
  await renderProducts();
  if($("#aisleView").classList.contains("active") && currentAisleId) await renderAisle();
  toast(next?"Depoda stok var olarak işaretlendi":"Depo stok işareti kaldırıldı");
}
async function renderProducts(){
  const [products,shelves,aisles]=await Promise.all([all("products"),all("shelves"),all("aisles")]);
  const q=$("#productSearch").value.toLocaleLowerCase("tr");
  const matched=products.filter(x=>[x.name,x.code,x.barcode].join(" ").toLocaleLowerCase("tr").includes(q));
  const groups=new Map();
  for(const p of matched){
    const key=restockGroupKey(p);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(p);
  }
  const list=[...groups.values()];
  $("#allProducts").innerHTML=list.length?list.map(items=>{
    const p=items[0];
    const locations=items.map(x=>{
      const sh=shelves.find(z=>z.id===x.shelfId);
      const ai=sh&&aisles.find(z=>z.id===sh.aisleId);
      return `${esc(ai?.name||"")} / ${esc(sh?.name||"Raf")}`;
    });
    const locationText=locations.length===1?locations[0]:`${locations.length} raf konumu`;
    const stockText=items.length===1?`Stok ${items[0].stock}/${items[0].capacity}`:`${items.length} raf kaydı • Toplam stok ${items.reduce((n,x)=>n+Number(x.stock||0),0)}`;
    const depotStock=items.some(x=>x.depotStock===true);
    return `<article class="product-row ${depotStock?"depot-stock":""}" data-product-group="${esc(p.id)}" role="button" tabindex="0">
      ${imgTag(p)}
      <div class="product-row-info"><strong>${esc(p.name)}</strong><small>${esc(p.code||"Kod yok")} • ${locationText}</small><small>${stockText}</small></div>
      <div class="row-spacer"></div>
      <button type="button" class="depot-toggle ${depotStock?"is-active":""}" data-toggle-depot="${esc(p.id)}" aria-pressed="${depotStock}">${depotStock?"✓ Depoda var":"Depoda stok var"}</button>
    </article>`;
  }).join(""):`<div class="empty">Ürün bulunamadı.</div>`;
}
let countStream=null,countTimer=null,countDetector=null;
function stopCountScanner(){if(countTimer)clearTimeout(countTimer);countTimer=null;if(countStream){countStream.getTracks().forEach(t=>t.stop());countStream=null}countDetector=null;const v=$("#countBarcodeVideo");if(v)v.srcObject=null}
async function startCountMode(){modal("Barkodla sayım",`<div class="field"><label>Barkod</label><input id="countBarcodeInput" inputmode="numeric" placeholder="Barkodu okut veya yaz"></div><button class="secondary full" id="countCameraBtn">▣ Kamerayla barkod okut</button><div id="countScannerArea" class="scanner-area" hidden><video id="countBarcodeVideo" playsinline muted></video><button class="ghost full" id="stopCountCameraBtn">Taramayı durdur</button></div><button class="primary full" id="findCountBtn">Ürünü bul</button><div id="countResult"></div>`);$("#countCameraBtn").onclick=startCountScanner;$("#stopCountCameraBtn").onclick=()=>{stopCountScanner();$("#countScannerArea").hidden=true};$("#findCountBtn").onclick=findCountProduct;$("#countBarcodeInput").onkeydown=e=>{if(e.key==="Enter")findCountProduct()}}
async function startCountScanner(){if(!navigator.mediaDevices?.getUserMedia||!("BarcodeDetector"in window)){toast("Kamera taraması desteklenmiyor; barkodu elle gir.");return}try{const fm=await BarcodeDetector.getSupportedFormats();countDetector=new BarcodeDetector({formats:fm.filter(x=>["ean_13","ean_8","upc_a","upc_e","code_128","code_39","itf"].includes(x))});$("#countScannerArea").hidden=false;const v=$("#countBarcodeVideo");countStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});v.srcObject=countStream;await v.play();const run=async()=>{if(!countStream)return;try{const r=await countDetector.detect(v);if(r.length){$("#countBarcodeInput").value=r[0].rawValue;stopCountScanner();$("#countScannerArea").hidden=true;findCountProduct();return}}catch{}countTimer=setTimeout(run,250)};run()}catch{stopCountScanner();toast("Kamera açılamadı. Barkodu elle girebilirsin.")}}
async function findCountProduct(){const code=$("#countBarcodeInput").value.trim();if(!code){toast("Barkod gir.");return}const p=(await all("products")).filter(x=>x.barcode===code);const out=$("#countResult");if(!p.length){out.innerHTML='<p class="muted">Bu barkoda kayıtlı ürün bulunamadı.</p>';return}const [s,a]=await Promise.all([all("shelves"),all("aisles")]);out.innerHTML=`<div class="field"><label>Sayım yapılacak raf</label><select id="countShelf">${p.map((x,i)=>{const sh=s.find(y=>y.id===x.shelfId),ai=sh&&a.find(y=>y.id===sh.aisleId);return `<option value="${i}">${esc(x.name)} — ${esc(ai?.name||"")} / ${esc(sh?.name||"")}</option>`}).join("")}</select></div><div id="countQuantityArea"></div><button class="primary full" id="chooseCountShelf">Rafı seç</button>`;$("#chooseCountShelf").onclick=()=>{const x=p[Number($("#countShelf").value)];$("#countQuantityArea").innerHTML=`<p class="muted">${esc(x.name)} • Mevcut stok: ${x.stock} • Kapasite: ${x.capacity}</p><div class="field"><label>Sayımda bulunan miktar</label><input id="countQty" type="number" min="0" step="1" inputmode="numeric"></div><button class="primary full" id="saveCount">Sayımı kaydet</button>`;$("#saveCount").onclick=async()=>{const el=$("#countQty"),v=Number(el.value);if(el.value===""||!Number.isInteger(v)||v<0){toast("Geçerli miktar gir.");return}x.stock=v;await put("products",x);closeModal();renderDashboard();renderRestock();renderProducts();if($("#aisleView").classList.contains("active"))renderAisle();toast("Sayım kaydedildi")}}}
async function exportBackup(){const d={version:2,aisles:await all("aisles"),shelves:await all("shelves"),products:await all("products"),expiryRecords:await all("expiryRecords")};const u=URL.createObjectURL(new Blob([JSON.stringify(d)],{type:"application/json"}));const a=document.createElement("a");a.href=u;a.download="reyon-takip-yedek.json";a.click();URL.revokeObjectURL(u);toast("Yedek hazır")}
async function importBackup(f){try{const d=JSON.parse(await f.text());if(!["aisles","shelves","products"].every(k=>Array.isArray(d[k])))throw 0;for(const k of ["aisles","shelves","products","expiryRecords"]){const rows=Array.isArray(d[k])?d[k]:[];const t=db.transaction(k,"readwrite");t.objectStore(k).clear();rows.forEach(x=>t.objectStore(k).put(x))}toast("Yedek yüklendi");setTimeout(()=>location.reload(),700)}catch{toast("Yedek okunamadı")}}

async function moveShelfProduct(productId, direction){
  if(direction !== -1 && direction !== 1) return;
  const products = await all("products");
  const current = products.find(p => p.id === productId);
  if(!current) return;

  const shelfProducts = products
    .filter(p => p.shelfId === current.shelfId)
    .sort((a,b) => (a.position ?? 0) - (b.position ?? 0));

  const index = shelfProducts.findIndex(p => p.id === productId);
  const targetIndex = index + direction;

  if(index < 0 || targetIndex < 0 || targetIndex >= shelfProducts.length){
    toast(direction < 0 ? "Ürün zaten ilk sırada." : "Ürün zaten son sırada.");
    return;
  }

  const temp = shelfProducts[index];
  shelfProducts[index] = shelfProducts[targetIndex];
  shelfProducts[targetIndex] = temp;

  for(let i = 0; i < shelfProducts.length; i++){
    shelfProducts[i].position = i;
    await put("products", shelfProducts[i]);
  }

  await renderAisle();
  toast("Ürün sırası güncellendi.");
}

document.addEventListener("click",e=>{const add=e.target.closest("#expiryFab");if(add){modal("SKT kaydı ekle",`<p class="muted">Ürünü kayıtlı ürünlerden seçebilir veya barkodla bulabilirsin.</p><button class="primary full" id="expiryChooseSaved">Kayıtlı ürünlerden seç</button><button class="secondary full" id="expiryChooseBarcode">Barkod okutarak seç</button>`);$("#expiryChooseSaved").onclick=()=>openExpiryForm();$("#expiryChooseBarcode").onclick=startExpiryBarcode;return;}const edit=e.target.closest("[data-edit-expiry]");if(edit){openExpiryForm(null,edit.dataset.editExpiry);return;}const remove=e.target.closest("[data-delete-expiry]");if(remove){deleteExpiry(remove.dataset.deleteExpiry);return;}const filter=e.target.closest("[data-expiry-filter]");if(filter){expiryFilter=filter.dataset.expiryFilter;renderExpiryView();return;}});
document.addEventListener("click",e=>{
  const move=e.target.closest("[data-move-product]");
  if(move){
    e.preventDefault();
    e.stopPropagation();
    moveShelfProduct(move.dataset.moveProduct, Number(move.dataset.direction));
  }
});
document.addEventListener("click",e=>{
  const depot=e.target.closest("[data-toggle-depot]");
  if(depot){
    e.preventDefault();
    // Ürün kartı da aynı tıklama olayını dinlediği için aynı hedefteki
    // sonraki document dinleyicilerinin detay penceresini açmasını engelle.
    e.stopImmediatePropagation();
    toggleDepotStock(depot.dataset.toggleDepot);
    return;
  }
});
document.addEventListener("click",e=>{
  const grouped=e.target.closest("[data-product-group]");
  if(grouped){e.stopPropagation();productGroupDetail(grouped.dataset.productGroup);}
});
document.addEventListener("keydown",e=>{
  if(e.key!=="Enter"&&e.key!==" ")return;
  const grouped=e.target.closest("[data-product-group]");
  if(grouped){e.preventDefault();productGroupDetail(grouped.dataset.productGroup);}
});
document.addEventListener("click",e=>{
  const view=e.target.closest("[data-view]");
  if(view){
    if(!$('#modalBackdrop').hidden)closeModalForNavigation();
    showView(view.dataset.view);
    return;
  }
  const editShelf=e.target.closest("[data-edit-shelf]");
  if(editShelf){e.preventDefault();e.stopPropagation();renameShelf(editShelf.dataset.editShelf);return;}
  const deleteShelfButton=e.target.closest("[data-delete-shelf]");
  if(deleteShelfButton){e.preventDefault();e.stopPropagation();deleteShelf(deleteShelfButton.dataset.deleteShelf);return;}
  const addProduct=e.target.closest("[data-add-shelf-product]");
  if(addProduct){e.preventDefault();e.stopPropagation();productForm(addProduct.dataset.addShelfProduct);return;}
  const restockAction=e.target.closest("[data-restock-product]");
  if(restockAction){e.preventDefault();e.stopPropagation();replenishProduct(restockAction.dataset.restockProduct);return;}
  const restockDetail=e.target.closest("[data-restock-detail]");
  if(restockDetail){productGroupDetail(restockDetail.dataset.restockDetail);return;}
  const open=e.target.closest("[data-open-aisle]");
  if(open){openAisle(open.dataset.openAisle);return;}
  const product=e.target.closest(".product-tile[data-product]");
  if(product){e.preventDefault();e.stopPropagation();productDetail(product.dataset.product);}
});
document.addEventListener("keydown",e=>{if(e.key!=="Enter"&&e.key!==" ")return;const card=e.target.closest(".aisle-card[data-open-aisle]");if(card){e.preventDefault();openAisle(card.dataset.openAisle);}});
$("#addAisleBtn").onclick=addAisle;$("#addShelfBtn").onclick=addShelf;$("#addProductBtn").onclick=()=>productForm();$("#countModeBtn").onclick=startCountMode;$("#backHomeBtn").onclick=()=>showView("dashboard");$("#editAisleBtn").onclick=async()=>{const a=(await all("aisles")).find(x=>x.id===currentAisleId);modal("Reyonu düzenle",`<form id="renameForm"><div class="field"><label>Reyon adı</label><input name="name" required value="${esc(a.name)}"></div><button class="primary full">Kaydet</button></form>`);$("#renameForm").onsubmit=async e=>{e.preventDefault();a.name=e.target.name.value.trim();await put("aisles",a);closeModal();renderAisle();renderDashboard()}};$("#deleteAisleBtn").onclick=()=>deleteAisle(currentAisleId);$("#closeModal").onclick=closeModal;$("#modalBackdrop").onclick=e=>{if(e.target.id==="modalBackdrop")closeModal()};$("#productSearch").oninput=renderProducts;$("#exportBtn").onclick=exportBackup;$("#importFile").onchange=e=>{if(e.target.files[0]&&confirm("Mevcut kayıtlar yedekteki kayıtlarla değiştirilecek. Devam edilsin mi?"))importBackup(e.target.files[0]);e.target.value=""};

// Alt gezinme çubuğunun gerçek yüksekliğini ölç; açılır pencereler bu alanın üstünde kalsın.
function updateBottomNavSpace(){
  const nav=document.querySelector('.nav');
  if(!nav)return;
  const height=Math.ceil(nav.getBoundingClientRect().height);
  document.documentElement.style.setProperty('--bottom-nav-height', `${height}px`);
}
updateBottomNavSpace();
window.addEventListener('resize',updateBottomNavSpace,{passive:true});
if('ResizeObserver' in window){
  const navResizeObserver=new ResizeObserver(updateBottomNavSpace);
  const navElement=document.querySelector('.nav');
  if(navElement)navResizeObserver.observe(navElement);
}

// Sabit Premium tema: renk seçimi kaldırıldı, tüm cihazlarda aynı görünüm kullanılır.
function initAppTheme(){
  const root=document.documentElement;
  root.style.setProperty("--theme-primary", "#b74716");
  root.style.setProperty("--theme-soft", "#f5e6cf");
  root.style.setProperty("--theme-ink", "#173a2a");
  root.style.setProperty("--theme-top", "#073c29");
}
initAppTheme();

(async()=>{try{db=await openDB();await renderDashboard();if("serviceWorker"in navigator)navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" })
      .then(reg => reg.update().catch(()=>{}))
      .catch(()=>{})}catch(e){alert("Yerel kayıt açılamadı. Chrome ile deneyin.")}})();