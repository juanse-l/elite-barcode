const DB_NAME = "elite_barcode_local";
const DB_VERSION = 1;
let db;
let stream = null;
let scanTimer = null;
let lastDetected = "";
let editingId = null;

const $ = id => document.getElementById(id);
const money = n => new Intl.NumberFormat("es-CO",{style:"currency",currency:"COP",maximumFractionDigits:0}).format(Number(n||0));

function openDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB_NAME,DB_VERSION);
    req.onupgradeneeded=()=>{
      const d=req.result;
      if(!d.objectStoreNames.contains("products")){
        const store=d.createObjectStore("products",{keyPath:"id",autoIncrement:true});
        store.createIndex("barcode","barcode",{unique:true});
        store.createIndex("name","name",{unique:false});
      }
    };
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
function txStore(mode="readonly"){return db.transaction("products",mode).objectStore("products")}
function allProducts(){return new Promise((resolve,reject)=>{const r=txStore().getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function saveProduct(p){
  return new Promise((resolve,reject)=>{
    const store=txStore("readwrite");const r=p.id?store.put(p):store.add(p);
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
}
function deleteProduct(id){return new Promise((resolve,reject)=>{const r=txStore("readwrite").delete(Number(id));r.onsuccess=resolve;r.onerror=()=>reject(r.error)})}
function getByBarcode(code){return new Promise((resolve,reject)=>{const r=txStore().index("barcode").get(code);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}

function showView(name){
  document.querySelectorAll(".view").forEach(v=>v.classList.add("hidden"));
  $(name+"View").classList.remove("hidden");
  document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
  if(name!=="scan") stopCamera();
  if(name==="catalog") renderProducts();
  if(name==="add") $("name").focus({preventScroll:true});
}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
$("newProductBtn").onclick=()=>{resetForm();showView("add")};
$("openScannerFromForm").onclick=()=>showView("scan");
$("cancelEdit").onclick=()=>{resetForm();showView("catalog")};

function resetForm(){
  $("productForm").reset();$("productId").value="";editingId=null;
  $("formTitle").textContent="Registrar producto";$("formMessage").textContent="";
}
function formMessage(msg,error=false){$("formMessage").textContent=msg;$("formMessage").classList.toggle("error",error)}
$("productForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const barcode=$("barcode").value.trim();
  const name=$("name").value.trim();
  if(!name){formMessage("Escribe el nombre del producto.",true);return}
  if(!barcode){formMessage("Registra el código de barras original del producto.",true);return}
  const existing=await getByBarcode(barcode);
  if(existing && existing.id!==editingId){formMessage("Ese código ya está registrado en: "+existing.name,true);return}
  const product={
    barcode,name,brand:$("brand").value.trim(),category:$("category").value.trim(),
    purchasePrice:Number($("purchasePrice").value||0),salePrice:Number($("salePrice").value||0),
    description:$("description").value.trim(),updatedAt:new Date().toISOString()
  };
  if(editingId) product.id=editingId; else product.createdAt=new Date().toISOString();
  try{await saveProduct(product);formMessage("Producto guardado correctamente.");resetForm();await renderProducts();showView("catalog")}
  catch(err){formMessage("No se pudo guardar. Verifica que el código no esté repetido.",true)}
});

async function renderProducts(){
  const all=await allProducts();const q=$("searchInput").value.trim().toLowerCase();
  const filtered=all.filter(p=>[p.name,p.barcode,p.brand,p.category].join(" ").toLowerCase().includes(q));
  $("totalCount").textContent=all.length;
  $("withBarcode").textContent=all.filter(p=>p.barcode).length;
  $("categoryCount").textContent=new Set(all.map(p=>p.category).filter(Boolean)).size;
  $("categoryOptions").innerHTML=[...new Set(all.map(p=>p.category).filter(Boolean))].map(c=>`<option value="${escapeHtml(c)}"></option>`).join("");
  $("productList").innerHTML=filtered.map(p=>`
    <article class="product">
      <div><h3>${escapeHtml(p.name)}</h3>
        <div class="meta">${escapeHtml(p.brand||"Sin marca")} · ${escapeHtml(p.category||"Sin categoría")}<br>Código: ${escapeHtml(p.barcode)}</div>
        <div class="price">${money(p.salePrice)}</div>
      </div>
      <div class="product-actions">
        <button class="mini" data-edit="${p.id}">Editar</button>
        <button class="mini delete" data-delete="${p.id}">Borrar</button>
      </div>
    </article>`).join("");
  $("emptyState").style.display=all.length===0?"block":filtered.length===0?"block":"none";
  $("emptyState").textContent=all.length===0?"Todavía no tienes productos registrados. Pulsa «Registrar» para comenzar.":"No encontramos productos con esa búsqueda.";
  document.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>editProduct(Number(b.dataset.edit)));
  document.querySelectorAll("[data-delete]").forEach(b=>b.onclick=async()=>{
    const p=all.find(x=>x.id===Number(b.dataset.delete));
    if(confirm(`¿Borrar «${p.name}» de este dispositivo?`)){await deleteProduct(p.id);renderProducts()}
  });
}
function escapeHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
async function editProduct(id){
  const p=(await allProducts()).find(x=>x.id===id);if(!p)return;
  editingId=id;$("productId").value=id;$("barcode").value=p.barcode;$("name").value=p.name;
  $("brand").value=p.brand||"";$("category").value=p.category||"";
  $("purchasePrice").value=p.purchasePrice||"";$("salePrice").value=p.salePrice||"";
  $("description").value=p.description||"";$("formTitle").textContent="Editar producto";
  showView("add");
}
$("searchInput").addEventListener("input",renderProducts);

async function startCamera(){
  if(!navigator.mediaDevices?.getUserMedia){$("scanStatus").textContent="Este navegador no permite acceder a la cámara. Escribe el código manualmente.";return}
  if(!("BarcodeDetector" in window)){
    $("scanStatus").textContent="La lectura nativa de códigos no está disponible en este navegador. Usa la entrada manual o una versión compatible de la aplicación.";
    return;
  }
  try{
    const supported=await BarcodeDetector.getSupportedFormats();
    const wanted=["ean_13","ean_8","upc_a","upc_e","code_128","code_39","itf","codabar"];
    const formats=wanted.filter(x=>supported.includes(x));
    const detector=new BarcodeDetector({formats});
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
    $("video").srcObject=stream;await $("video").play();
    $("video").classList.add("active");$("cameraPlaceholder").classList.add("hidden");
    $("startCamera").disabled=true;$("stopCamera").disabled=false;
    $("scanStatus").textContent="Cámara activa. Enfoca el código dentro de la imagen.";
    const tick=async()=>{
      if(!stream)return;
      try{
        const codes=await detector.detect($("video"));
        if(codes.length){
          const value=codes[0].rawValue;
          if(value && value!==lastDetected){lastDetected=value;$("barcode").value=value;$("manualBarcode").value=value;await lookupBarcode(value)}
        }
      }catch(e){}
      if(stream)scanTimer=setTimeout(tick,250);
    };
    tick();
  }catch(err){$("scanStatus").textContent="No se pudo abrir la cámara. Revisa los permisos del navegador y vuelve a intentarlo."}
}
function stopCamera(){
  if(scanTimer)clearTimeout(scanTimer);scanTimer=null;
  if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}
  if($("video")){$("video").pause();$("video").srcObject=null;$("video").classList.remove("active")}
  if($("cameraPlaceholder"))$("cameraPlaceholder").classList.remove("hidden");
  if($("startCamera"))$("startCamera").disabled=false;
  if($("stopCamera"))$("stopCamera").disabled=true;
}
$("startCamera").onclick=startCamera;$("stopCamera").onclick=stopCamera;

async function lookupBarcode(code){
  const p=await getByBarcode(code);
  $("scanResult").classList.remove("hidden");
  if(p){
    $("scanResult").innerHTML=`<b>Producto encontrado</b><h2>${escapeHtml(p.name)}</h2><p>Código: ${escapeHtml(p.barcode)}</p><p>Marca: ${escapeHtml(p.brand||"No indicada")}</p><p>Precio de venta: ${money(p.salePrice)}</p><button class="primary full" id="editFound">Editar producto</button>`;
    $("editFound").onclick=()=>editProduct(p.id);
    $("scanStatus").textContent="Código reconocido: "+code;
  }else{
    $("scanResult").innerHTML=`<b>Producto no registrado</b><p>Código leído: ${escapeHtml(code)}</p><button class="primary full" id="registerFound">Registrar este producto</button>`;
    $("registerFound").onclick=()=>{$("barcode").value=code;resetOtherFields();showView("add");$("barcode").value=code};
    $("scanStatus").textContent="Código leído. Puedes registrarlo.";
  }
}
function resetOtherFields(){$("name").value="";$("brand").value="";$("category").value="";$("purchasePrice").value="";$("salePrice").value="";$("description").value=""}
$("findBarcode").onclick=()=>{const c=$("manualBarcode").value.trim();if(c)lookupBarcode(c);else $("scanStatus").textContent="Escribe primero un código."};
$("manualBarcode").addEventListener("keydown",e=>{if(e.key==="Enter")$("findBarcode").click()});

$("exportBtn").onclick=async()=>{
  const data={app:"Elite Barcode",version:1,exportedAt:new Date().toISOString(),products:await allProducts()};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="elite-barcode-backup-"+new Date().toISOString().slice(0,10)+".json";a.click();URL.revokeObjectURL(url);
  $("backupMessage").textContent="Copia descargada.";
};
$("importBtn").onclick=async()=>{
  const file=$("importFile").files[0];if(!file){$("backupMessage").textContent="Selecciona primero un archivo JSON.";return}
  try{
    const data=JSON.parse(await file.text());if(!Array.isArray(data.products))throw new Error("Formato");
    let count=0;
    for(const raw of data.products){
      if(!raw.barcode||!raw.name)continue;
      const existing=await getByBarcode(String(raw.barcode));
      const p={barcode:String(raw.barcode),name:String(raw.name),brand:raw.brand||"",category:raw.category||"",purchasePrice:Number(raw.purchasePrice||0),salePrice:Number(raw.salePrice||0),description:raw.description||"",updatedAt:new Date().toISOString()};
      if(existing)p.id=existing.id;else p.createdAt=raw.createdAt||new Date().toISOString();
      await saveProduct(p);count++;
    }
    $("backupMessage").textContent=`Importación terminada: ${count} productos procesados.`;renderProducts();
  }catch(e){$("backupMessage").textContent="No se pudo importar. Comprueba que sea una copia válida de Elite Barcode."}
};

(async()=>{
  try{db=await openDB();await renderProducts()}
  catch(e){alert("No se pudo abrir la base de datos local. Comprueba que el navegador permita almacenamiento.")}
  if("serviceWorker" in navigator){
    try{await navigator.serviceWorker.register("./service-worker.js")}catch(e){}
  }
})();
