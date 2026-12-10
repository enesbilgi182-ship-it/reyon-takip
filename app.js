const DB_NAME="reyon-takip-db", DB_VERSION=1;
let db, currentAisleId=null, currentProductId=null;
const $=s=>document.querySelector(s);
const uid=()=>crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random();
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,DB_VERSION);req.onupgradeneeded=()=>{const d=req.result;["aisles","shelves","products"].forEach(n=>{if(!d.objectStoreNames.contains(n))d.createObjectStore(n,{keyPath:"id"})})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function all(store){return new Promise((res,rej)=>{const r=db.transaction(store).objectStore(store).getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function put(store,obj){return new Promise((res,rej)=>{const t=db.transaction(store,"readwrite");t.objectStore(store).put(obj);t.oncomplete=()=>res();t.onerror=()=>rej(t.error)})}
function del(store,id){return new Promise((res,rej)=>{const t=db.transaction(store,"readwrite");t.objectStore(store).delete(id);t.oncomplete=()=>res();t.onerror=()=>rej(t.error)})}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function toast(msg){const el=$("#toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2200)}
function showView(id){document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id===id));document.querySelectorAll(".nav-btn").forEach(b=>b.classList.toggle("active",b.dataset.view===id));if(id==="dashboard")renderDashboard();if(id==="restockView")renderRestock();if(id==="productsView")renderProducts()}
function modal(title,html){$("#modalTitle").textContent=title;$("#modalBody").innerHTML=html;$("#modalBackdrop").hidden=false}
let scanStream=null, scanTimer=null, scanDetector=null;
function stopBarcodeScan(){if(scanTimer)clearTimeout(scanTimer);scanTimer=null;if(scanStream){scanStream.getTracks().forEach(t=>t.stop());scanStream=null}scanDetector=null;const v=$("#barcodeVideo");if(v)v.srcObject=null}
function closeModal(){stopBarcodeScan();$("#modalBackdrop").hidden=true;$("#modalBody").innerHTML=""}
async function startBarcodeScan(){
 if(!navigator.mediaDevices?.getUserMedia){toast("Kamera kullanılamıyor; barkodu elle girebilirsin.");return}
 if(!("BarcodeDetector" in window)){toast("Bu Chrome sürümü barkod taramayı desteklemiyor; barkodu elle gir.");return}
 try{const supported=await BarcodeDetector.getSupportedFormats();const formats=["ean_13","ean_8","upc_a","upc_e","code_128","code_39","itf"].filter(x=>supported.includes(x));scanDetector=new BarcodeDetector({formats});const area=$("#scannerArea");area.hidden=false;const video=$("#barcodeVideo");scanStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});video.srcObject=scanStream;await video.play();const scan=async()=>{if(!scanStream)return;try{const found=await scanDetector.detect(video);if(found.length){$("#productForm").elements.barcode.value=found[0].rawValue;stopBarcodeScan();area.hidden=true;toast("Barkod okundu");return}}catch(e){}scanTimer=setTimeout(scan,250)};scan()}catch(e){stopBarcodeScan();$("#scannerArea").hidden=true;toast("Kamera izni verilemedi. Barkodu elle girebilirsin.")}
}
function imgTag(p,cls=""){return p.photo?`<img class="${cls}" src="${p.photo}" alt="${esc(p.name)}">`:`<div class="${cls||"product-placeholder"}">▧</div>`}
async function renderDashboard(){const [a,s,p]=await Promise.all([all("aisles"),all("shelves"),all("products")]);$("#totalProducts").textContent=p.length;const low=p.filter(x=>Math.max(0,x.capacity-x.stock)>0);$("#lowProducts").textContent=low.length;$("#totalNeed").textContent=low.reduce((n,x)=>n+Math.max(0,x.capacity-x.stock),0);$("#aisleList").innerHTML=a.length?a.map(x=>{const ss=s.filter(y=>y.aisleId===x.id);const count=p.filter(y=>ss.some(z=>z.id===y.shelfId)).length;return `<article class="aisle-card"><div><h3>${esc(x.name)}</h3><p>${ss.length} raf • ${count} ürün</p></div><button class="aisle-open" data-open-aisle="${x.id}">Aç →</button></article>`}).join(""):`<div class="empty">Henüz reyon eklenmedi.<br>“Reyon ekle” ile başlayabilirsin.</div>`}
async function renderAisle(){const [a,s,p]=await Promise.all([all("aisles"),all("shelves"),all("products")]);const aisle=a.find(x=>x.id===currentAisleId);if(!aisle){showView("dashboard");return}$("#aisleTitle").textContent=aisle.name;const ss=s.filter(x=>x.aisleId===aisle.id).sort((x,y)=>x.order-y.order);$("#shelfList").innerHTML=ss.length?ss.map(sh=>{const pp=p.filter(x=>x.shelfId===sh.id).sort((x,y)=>(x.position??0)-(y.position??0));return `<section class="shelf" data-shelf="${sh.id}"><div class="shelf-label"><span>${esc(sh.name)}</span><button class="ghost small" data-add-to-shelf="${sh.id}">+ Ürün</button></div><div class="products-on-shelf">${pp.map((pr,i)=>`<div class="product-slot" draggable="true" data-drag-product="${pr.id}" data-shelf-id="${sh.id}" data-position="${i}"><button class="product-tile" data-product="${pr.id}">${imgTag(pr)}<strong>${esc(pr.name)}</strong><small>${pr.stock}/${pr.capacity} adet</small></button><div class="position-controls"><button type="button" aria-label="Sola taşı" data-move-product="${pr.id}" data-direction="-1">‹</button><button type="button" aria-label="Sağa taşı" data-move-product="${pr.id}" data-direction="1">›</button></div></div>`).join("")}${pp.length?"":`<div class="muted" style="grid-column:1/-1;padding:12px;text-align:center">Bu rafta henüz ürün yok.</div>`}</div><div class="shelf-foot"></div></section>`}).join(""):`<div class="empty">Bu reyonda raf yok. “Raf ekle” ile ilk rafını oluştur.</div>`}
function openAisle(id){currentAisleId=id;showView("aisleView");renderAisle()}
function addAisle(){modal("Yeni reyon",`<form id="aisleForm"><div class="field"><label>Reyon adı</label><input name="name" required placeholder="Örn. İçecek Reyonu"></div><button class="primary full">Reyonu oluştur</button></form>`);$("#aisleForm").onsubmit=async e=>{e.preventDefault();await put("aisles",{id:uid(),name:e.target.name.value.trim()});closeModal();renderDashboard();toast("Reyon oluşturuldu")}}
async function addShelf(){const ss=await all("shelves");modal("Raf ekle",`<form id="shelfForm"><div class="field"><label>Raf adı / numarası</label><input name="name" required placeholder="Örn. Raf 1"></div><button class="primary full">Rafı ekle</button></form>`);$("#shelfForm").onsubmit=async e=>{e.preventDefault();await put("shelves",{id:uid(),aisleId:currentAisleId,name:e.target.name.value.trim(),order:ss.filter(x=>x.aisleId===currentAisleId).length});closeModal();renderAisle();toast("Raf eklendi")}}
async function productForm(shelfId=null,product=null){const [aisles,shelves]=await Promise.all([all("aisles"),all("shelves")]);const selectedShelf=shelfId||product?.shelfId||"";modal(product?"Ürünü düzenle":"Yeni ürün",`<form id="productForm">
<div class="field"><label>Ürün adı</label><input name="name" required value="${esc(product?.name||"")}" placeholder="Ürün adı"></div>
<div class="form-grid"><div class="field"><label>Ürün kodu</label><input name="code" value="${esc(product?.code||"")}" placeholder="Ürün kodu"></div><div class="field"><label>Barkod</label><input name="barcode" inputmode="numeric" value="${esc(product?.barcode||"")}" placeholder="Barkod"><button type="button" class="secondary small" id="scanBarcodeBtn">▣ Barkod tara</button></div></div><div id="scannerArea" class="scanner-area" hidden><video id="barcodeVideo" playsinline muted></video><p class="muted">Barkodu kameraya göster. Okununca otomatik doldurulur.</p><button type="button" class="ghost small" id="stopScanBtn">Taramayı durdur</button></div>
<div class="field"><label>Raf</label><select name="shelfId" required>${shelves.map(s=>`<option value="${s.id}" ${s.id===selectedShelf?"selected":""}>${esc(aisles.find(a=>a.id===s.aisleId)?.name||"Reyon")} • ${esc(s.name)}</option>`).join("")}</select></div>
<div class="form-grid"><div class="field"><label>Raf kapasitesi</label><input name="capacity" type="number" min="0" step="1" required value="${product?.capacity??0}"></div><div class="field"><label>Anlık stok</label><input name="stock" type="number" min="0" step="1" required value="${product?.stock??0}"></div></div>
<div class="field"><label>Ürün fotoğrafı</label><input name="photo" type="file" accept="image/*"><small class="muted">Fotoğrafı galeriden seçebilirsin.</small></div>
<button class="primary full">Kaydet</button></form>`);$("#scanBarcodeBtn").onclick=startBarcodeScan;$("#stopScanBtn").onclick=()=>{stopBarcodeScan();$("#scannerArea").hidden=true};$("#productForm").onsubmit=async e=>{e.preventDefault();const f=e.target;let photo=product?.photo||"";const file=f.photo.files[0];if(file){photo=await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(file)})}const shelfItems=(await all("products")).filter(x=>x.shelfId===f.shelfId.value);const obj={id:product?.id||uid(),position:product?.position??shelfItems.length,familyId:product?.familyId||(product?.id||uid()),name:f.name.value.trim(),code:f.code.value.trim(),barcode:f.barcode.value.trim(),shelfId:f.shelfId.value,capacity:Number(f.capacity.value),stock:Number(f.stock.value),photo};if(obj.stock<0||obj.capacity<0){toast("Negatif değer girilemez");return}if(product){const existing=await all("products");for(const item of existing){if(item.id!==obj.id&&(item.familyId||item.id)===(product.familyId||product.id)){item.name=obj.name;item.code=obj.code;item.barcode=obj.barcode;item.photo=obj.photo;await put("products",item)}}}await put("products",obj);closeModal();if($("#aisleView").classList.contains("active"))renderAisle();renderDashboard();toast("Ürün kaydedildi")}}
async function productDetail(id){const p=(await all("products")).find(x=>x.id===id);if(!p)return;currentProductId=id;const sh=(await all("shelves")).find(x=>x.id===p.shelfId);const a=sh?(await all("aisles")).find(x=>x.id===sh.aisleId):null;const need=Math.max(0,p.capacity-p.stock);modal(p.name,`${p.photo?`<img class="detail-photo" src="${p.photo}" alt="">`:""}<div class="detail-grid"><div class="detail-cell"><span>Ürün kodu</span><strong>${esc(p.code||"—")}</strong></div><div class="detail-cell"><span>Barkod</span><strong>${esc(p.barcode||"—")}</strong></div><div class="detail-cell"><span>Raf kapasitesi</span><strong>${p.capacity}</strong></div><div class="detail-cell"><span>Anlık stok</span><strong>${p.stock}</strong></div><div class="detail-cell"><span>İkmal ihtiyacı</span><strong style="color:${need?"#b5473d":"#246b4b"}">${need}</strong></div><div class="detail-cell"><span>Konum</span><strong>${esc(a?.name||"")} / ${esc(sh?.name||"")}</strong></div></div><div class="actions"><button class="secondary" id="countBtn">Sayım yap</button><button class="secondary" id="adjustBtn">+ / − Stok</button><button class="ghost" id="editProductBtn">Ürün bilgilerini düzenle</button><button class="ghost" id="deleteProductBtn">Bu raftan sil</button></div>`);$("#countBtn").onclick=()=>stockForm(p,"count");$("#adjustBtn").onclick=()=>stockForm(p,"adjust");$("#editProductBtn").onclick=()=>productForm(null,p);$("#deleteProductBtn").onclick=async()=>{if(confirm("Bu ürün silinsin mi?")){await del("products",p.id);closeModal();renderAisle();renderProducts();toast("Ürün silindi")}}}

function stockForm(p,mode){modal(mode==="count"?"Sayım sonucu gir":"Stok ekle / çıkar",`<p class="muted">Mevcut stok: <b>${p.stock}</b> • Kapasite: <b>${p.capacity}</b></p><form id="stockForm">${mode==="count"?`<div class="field"><label>Sayımda bulunan miktar</label><input name="value" type="number" min="0" step="1" required value="${p.stock}"></div>`:`<div class="field"><label>Değişim miktarı (+ ekle, − çıkar)</label><input name="value" type="number" step="1" required placeholder="Örn. 5 veya -3"></div>`}<button class="primary full">Stoku kaydet</button></form>`);$("#stockForm").onsubmit=async e=>{e.preventDefault();const v=Number(e.target.value.value);const next=mode==="count"?v:p.stock+v;if(!Number.isInteger(next)||next<0){toast("Stok 0'dan küçük veya küsuratlı olamaz");return}p.stock=next;await put("products",p);closeModal();renderAisle();renderDashboard();toast("Stok güncellendi")}}
async function renderRestock(){const p=await all("products"),s=await all("shelves"),a=await all("aisles");const needed=p.map(x=>({...x,need:Math.max(0,x.capacity-x.stock)})).filter(x=>x.need>0);$("#restockCount").textContent=`${needed.length} ürün`;$("#restockList").innerHTML=needed.length?needed.sort((x,y)=>y.need-x.need).map(x=>{const sh=s.find(z=>z.id===x.shelfId),ai=sh&&a.find(z=>z.id===sh.aisleId);return `<article class="restock-row">${imgTag(x)}<div><strong>${esc(x.name)}</strong><small>${esc(ai?.name||"")} • ${esc(sh?.name||"")} • Stok ${x.stock}/${x.capacity}</small></div><div class="row-spacer"></div><div class="need-number">+${x.need}</div></article>`}).join(""):`<div class="empty">Harika! Şu anda ikmal gerektiren ürün yok.</div>`}
async function renderProducts(){const [p,s,a]=await Promise.all([all("products"),all("shelves"),all("aisles")]);const q=$("#productSearch").value.toLocaleLowerCase("tr");const list=p.filter(x=>[x.name,x.code,x.barcode].join(" ").toLocaleLowerCase("tr").includes(q));$("#allProducts").innerHTML=list.length?list.map(x=>{const sh=s.find(z=>z.id===x.shelfId),ai=sh&&a.find(z=>z.id===sh.aisleId);return `<article class="product-row" data-product="${x.id}">${imgTag(x)}<div><strong>${esc(x.name)}</strong><small>${esc(x.code||"Kod yok")} • ${esc(ai?.name||"")} / ${esc(sh?.name||"")}</small><small>Stok ${x.stock} / Kapasite ${x.capacity}</small></div><div class="row-spacer"></div><b style="color:${x.stock<x.capacity?"#b5473d":"#246b4b"}">${Math.max(0,x.capacity-x.stock)}</b></article>`}).join(""):`<div class="empty">Aramana uygun ürün bulunamadı.</div>`}
async function exportBackup(){const data={version:1,createdAt:new Date().toISOString(),aisles:await all("aisles"),shelves:await all("shelves"),products:await all("products")};const blob=new Blob([JSON.stringify(data)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="reyon-takip-yedek-"+new Date().toISOString().slice(0,10)+".json";a.click();URL.revokeObjectURL(url);toast("Yedek dosyası hazır")}
async function importBackup(file){try{const data=JSON.parse(await file.text());if(!Array.isArray(data.aisles)||!Array.isArray(data.shelves)||!Array.isArray(data.products))throw Error();for(const n of ["aisles","shelves","products"]){const tx=db.transaction(n,"readwrite");tx.objectStore(n).clear();data[n].forEach(x=>tx.objectStore(n).put(x))}toast("Yedek geri yüklendi");setTimeout(()=>location.reload(),700)}catch{toast("Yedek dosyası okunamadı")}}
document.addEventListener("dragstart",e=>{const slot=e.target.closest("[data-drag-product]");if(!slot)return;draggedProductId=slot.dataset.dragProduct;e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",draggedProductId);slot.classList.add("dragging")});
document.addEventListener("dragend",e=>{const slot=e.target.closest("[data-drag-product]");if(slot)slot.classList.remove("dragging");document.querySelectorAll(".drop-target").forEach(x=>x.classList.remove("drop-target"));draggedProductId=null});
document.addEventListener("dragover",e=>{const slot=e.target.closest("[data-drag-product]");if(slot&&draggedProductId){e.preventDefault();slot.classList.add("drop-target")}});
document.addEventListener("dragleave",e=>{const slot=e.target.closest("[data-drag-product]");if(slot)slot.classList.remove("drop-target")});
document.addEventListener("drop",e=>{const slot=e.target.closest("[data-drag-product]");if(!slot||!draggedProductId)return;e.preventDefault();slot.classList.remove("drop-target");reorderProduct(draggedProductId,slot.dataset.dragProduct)});
document.addEventListener("click",e=>{const move=e.target.closest("[data-move-product]");if(move){e.stopPropagation();moveProduct(move.dataset.moveProduct,Number(move.dataset.direction));return}});
document.addEventListener("click",e=>{const nav=e.target.closest("[data-view]");if(nav)showView(nav.dataset.view);const go=e.target.closest("[data-go]");if(go)showView(go.dataset.go);const op=e.target.closest("[data-open-aisle]");if(op)openAisle(op.dataset.openAisle);const pr=e.target.closest("[data-product]");if(pr)productDetail(pr.dataset.product);const sh=e.target.closest("[data-add-to-shelf]");if(sh)productForm(sh.dataset.addToShelf)});
$("#addAisleBtn").onclick=addAisle;$("#addShelfBtn").onclick=addShelf;$("#addProductBtn").onclick=()=>productForm();$("#editAisleBtn").onclick=async()=>{const a=(await all("aisles")).find(x=>x.id===currentAisleId);modal("Reyon adını düzenle",`<form id="renameForm"><div class="field"><label>Reyon adı</label><input name="name" required value="${esc(a.name)}"></div><button class="primary full">Kaydet</button></form>`);$("#renameForm").onsubmit=async e=>{e.preventDefault();a.name=e.target.name.value.trim();await put("aisles",a);closeModal();renderAisle();renderDashboard()}};$("#closeModal").onclick=closeModal;$("#modalBackdrop").addEventListener("click",e=>{if(e.target.id==="modalBackdrop")closeModal()});$("#productSearch").addEventListener("input",renderProducts);$("#exportBtn").onclick=exportBackup;$("#importFile").onchange=e=>{if(e.target.files[0]&&confirm("Mevcut kayıtlar yedekteki kayıtlarla değiştirilecek. Devam edilsin mi?"))importBackup(e.target.files[0]);e.target.value=""};
(async()=>{try{db=await openDB();await renderDashboard();if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{});}catch(e){alert("Bu tarayıcı yerel veri kaydını desteklemiyor. Chrome ile açmayı dene.")}})();

// BARKODLA SAYIM MODU
let countScanStream = null;
let countScanTimer = null;
let countDetector = null;

function stopCountScanner() {
  if (countScanTimer) clearTimeout(countScanTimer);
  countScanTimer = null;

  if (countScanStream) {
    countScanStream.getTracks().forEach(t => t.stop());
    countScanStream = null;
  }

  countDetector = null;

  const video = $("#countBarcodeVideo");
  if (video) video.srcObject = null;
}

const oldCloseModal = closeModal;
closeModal = function () {
  stopCountScanner();
  oldCloseModal();
};

async function startCountMode() {
  modal("Barkodla sayım", `
    <div class="field">
      <label>Barkod numarası</label>
      <input id="countBarcodeInput" inputmode="numeric"
        placeholder="Barkodu okut veya elle gir">
    </div>

    <button type="button" class="secondary full"
      id="countCameraBtn">▣ Kamerayla barkod okut</button>

    <div id="countScannerArea" class="scanner-area" hidden>
      <video id="countBarcodeVideo" playsinline muted></video>
      <button type="button" class="ghost small"
        id="stopCountCameraBtn">Taramayı durdur</button>
    </div>

    <button type="button" class="primary full"
      id="findCountProductBtn">Ürünü bul</button>

    <div id="countResult"></div>
  `);

  $("#countCameraBtn").onclick = startCountCamera;
  $("#stopCountCameraBtn").onclick = () => {
    stopCountScanner();
    $("#countScannerArea").hidden = true;
  };

  $("#findCountProductBtn").onclick = findCountProduct;

  $("#countBarcodeInput").onkeydown = e => {
    if (e.key === "Enter") findCountProduct();
  };
}

async function startCountCamera() {
  if (!navigator.mediaDevices?.getUserMedia ||
      !("BarcodeDetector" in window)) {
    toast("Kamera desteklenmiyor. Barkodu elle girebilirsin.");
    return;
  }

  try {
    const formats = await BarcodeDetector.getSupportedFormats();
    const allowed = [
      "ean_13", "ean_8", "upc_a",
      "upc_e", "code_128", "code_39", "itf"
    ].filter(x => formats.includes(x));

    countDetector = new BarcodeDetector({ formats: allowed });

    $("#countScannerArea").hidden = false;

    const video = $("#countBarcodeVideo");
    countScanStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false
    });

    video.srcObject = countScanStream;
    await video.play();

    const scan = async () => {
      if (!countScanStream) return;

      try {
        const result = await countDetector.detect(video);

        if (result.length) {
          $("#countBarcodeInput").value = result[0].rawValue;
          stopCountScanner();
          $("#countScannerArea").hidden = true;
          findCountProduct();
          return;
        }
      } catch (e) {}

      countScanTimer = setTimeout(scan, 250);
    };

    scan();
  } catch (e) {
    stopCountScanner();
    toast("Kamera açılamadı. Barkodu elle girebilirsin.");
  }
}

async function findCountProduct() {
  const barcode = $("#countBarcodeInput").value.trim();

  if (!barcode) {
    toast("Önce barkod gir.");
    return;
  }

  const products = await all("products");
  const matches = products.filter(p => p.barcode === barcode);

  if (!matches.length) {
    $("#countResult").innerHTML =
      `<p class="muted">Bu barkoda ait ürün bulunamadı.</p>`;
    return;
  }

  const shelves = await all("shelves");
  const aisles = await all("aisles");

  $("#countResult").innerHTML = `
    <div class="field">
      <label>Sayım yapılacak rafı seç</label>
      <select id="countShelfSelect">
        ${matches.map((p, i) => {
          const sh = shelves.find(s => s.id === p.shelfId);
          const ai = sh && aisles.find(a => a.id === sh.aisleId);

          return `<option value="${i}">
            ${esc(p.name)} — ${esc(ai?.name || "")} / ${esc(sh?.name || "")}
          </option>`;
        }).join("")}
      </select>
    </div>

    <div id="countQuantityArea"></div>

    <button type="button" class="primary full"
      id="confirmCountBtn">Rafı ve sayımı onayla</button>
  `;

  $("#confirmCountBtn").onclick = () => {
    const selected = Number($("#countShelfSelect").value);
    const product = matches[selected];

    $("#countQuantityArea").innerHTML = `
      <p class="muted">
        ${esc(product.name)} • Mevcut stok: ${product.stock}
      </p>
      <div class="field">
        <label>Sayımda bulunan miktar</label>
        <input id="countQuantity" type="number"
          min="0" step="1" required>
      </div>
      <button type="button" class="primary full"
        id="saveCountBtn">Stoku kaydet</button>
    `;

    $("#saveCountBtn").onclick = async () => {
      const input = $("#countQuantity");
      const value = Number(input.value);

      if (input.value === "" ||
          !Number.isInteger(value) || value < 0) {
        toast("Geçerli bir miktar gir.");
        return;
      }

      product.stock = value;
      await put("products", product);

      closeModal();
      renderDashboard();
      renderRestock();

      if ($("#aisleView").classList.contains("active")) {
        renderAisle();
      }

      toast("Sayım kaydedildi.");
    };
  };
}

const countModeButton = $("#countModeBtn");

if (countModeButton) {
  countModeButton.addEventListener("click", startCountMode);
}
