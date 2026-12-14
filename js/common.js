/* vidas_ — utilidades comunes: datos, perfil, recuento, panel de información al pasar el ratón */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const LVLN = {f:"Fácil", d:"Difícil", i:"Casi imposible", p:"Prohibida por ley", s:"Sin datos"};
const EJES = {EST:"Estudios", FAM:"Familia", VID:"Vida", MOV:"Movimiento y fronteras", VOZ:"Voz y derechos", DIN:"Dinero y propiedad"};
const BARR = {"Legal":"Legal", "Económica":"Económica", "Social":"Social", "Física o de acceso":"Física o de acceso"};
const KEY = "vidas-perfil";
const pad2 = n => String(n).padStart(2, "0");

async function loadData(){
  const d = await (await fetch("data/datos.json")).json();
  VidasMapa.setData(d);
  return d;
}
function refProfile(){ const p = {}; VidasMapa.COND.forEach(c => p[c.k] = c.ref); return p; }

/* desplegable con el estilo del diseño: «> » delante y flecha a la derecha */
function ddHTML(id, label, opts, placeholder){
  return `<div class="field"><label for="${id}">${label}</label><div class="dd"><select id="${id}" class="empty"><option value="">${placeholder || "Elige…"}</option>${opts.map(o => `<option value="${o[0]}">${o[1]}</option>`).join("")}</select></div></div>`;
}
const COND_IDX = k => "c" + VidasMapa.COND.findIndex(c => c.k === k);
const FORM_GROUPS = [
  ["Territorio", ["PAIS"]],
  ["Identidad", ["Género", "Orientación sexual", "Pertenencia a una minoría discriminada"]],
  ["Contexto", ["Situación económica familiar", "Contactos en el entorno", "Discapacidad", "Situación legal"]],
  ["Complementarios", ["Entorno rural o urbano", "Influencia de la religión en el entorno"]]
];
const LABELS = {PAIS:"País", "Género":"Género", "Orientación sexual":"Orientación sexual", "Pertenencia a una minoría discriminada":"Minoría discriminada",
  "Situación económica familiar":"Situación económica familiar", "Contactos en el entorno":"Contactos en el entorno", "Discapacidad":"Discapacidad",
  "Situación legal":"Situación legal", "Entorno rural o urbano":"Entorno", "Influencia de la religión en el entorno":"Influencia de la religión"};
const LIVE_ORDER = ["PAIS", "Género", "Orientación sexual", "Pertenencia a una minoría discriminada", "Situación económica familiar", "Contactos en el entorno", "Discapacidad", "Situación legal", "Entorno rural o urbano", "Influencia de la religión en el entorno"];

function fieldHTML(key, d){
  if (key === "PAIS") return ddHTML("f-PAIS", LABELS.PAIS, d.paises.map(p => [p[0], p[1]]), "Elige un país");
  const c = VidasMapa.COND.find(x => x.k === key);
  return ddHTML("f-" + COND_IDX(key), LABELS[key], c.opts.map(o => [o, o]));
}
function selFor(key){ return $("#" + (key === "PAIS" ? "f-PAIS" : "f-" + COND_IDX(key))); }
/* lee el formulario: país + perfil (lo que no se elige cuenta como referencia) + cuántos campos se han rellenado */
function readForm(){
  const ref = refProfile(), profile = {}, touched = {}; let done = 0;
  const pais = selFor("PAIS").value; if (pais) done++;
  VidasMapa.COND.forEach(c => { const v = selFor(c.k).value; profile[c.k] = v || ref[c.k]; if (v){ touched[c.k] = v; done++; } });
  return {pais, profile, touched, done};
}
function wireEmpty(){ $$(".dd select").forEach(s => { const f = () => s.classList.toggle("empty", !s.value); s.addEventListener("change", f); f(); }); }
/* semilla de la disposición: distinta en cada test (como en tu versión) */
const newSeed = () => 1 + Math.floor(Math.random() * 99999);
function saveProfile(o){ sessionStorage.setItem(KEY, JSON.stringify(o)); }
function loadProfile(){ try { return JSON.parse(sessionStorage.getItem(KEY)); } catch(e){ return null; } }

/* recuento de 4 filas, como en el diseño */
function recuentoHTML(cnt){
  const nm = {f:"Fáciles", d:"Difíciles", i:"Casi imposibles", p:"Prohibida por ley"};
  return ["f","d","i","p"].map(n => `<div class="rrow"><span>${nm[n]}</span><i></i><b>[${pad2(cnt[n] || 0)}]</b></div>`).join("");
}
/* barra de progreso en píxeles (16 cuadros) */
function progressHTML(done, total, live){
  const n = Math.round(done / total * 16);
  return `<div class="lbl">${live ? "EN VIVO" : "PROGRESO"}</div><div class="pxs">${Array.from({length:16}, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</div><div class="pct">${Math.round(done / total * 100)}% completado ......</div>`;
}

/* barrera principal de una vida: el tipo que más resta (prohibición = 3). Las fáciles no llevan barrera. */
function barrera(ev){
  if (!ev || ev.nivel === "f" || ev.nivel === "s") return null;
  const t = {}; (ev.ms || []).forEach(m => { t[m[6]] = (t[m[6]] || 0) + (m[5] ? 3 : -m[4]); });
  const ks = Object.keys(t).sort((a, b) => t[b] - t[a]);
  return ks.length ? ks[0] : "Legal";
}

/* número de la vida (1–32) en el orden de los ejes del diseño */
const ORDEN = ["EST01","EST02","EST03","EST04","EST05","EST06","FAM01","FAM02","FAM03","FAM04","FAM05","FAM06","VID01","VID02","VID03","VID04","VID05","VID06","MOV01","MOV02","MOV03","MOV04","VOZ01","VOZ02","VOZ03","VOZ04","VOZ05","VOZ06","DIN01","DIN02","DIN03","DIN04"];
const numOf = id => ORDEN.indexOf(id) + 1;

/* ---------- panel de información (al pasar el ratón por una región) ---------- */
function tipInit(){
  if ($("#tip")) return;
  const t = document.createElement("div"); t.id = "tip"; t.setAttribute("role", "tooltip"); document.body.appendChild(t);
}
function tipShow(v, ev, e){
  const t = $("#tip"); if (!t) return;
  const bar = barrera(ev), eje = EJES[v.categoria] || "";
  const lines = [];
  const proh = ev.ms.some(m => m[5]);
  if (proh) lines.push("La ley del territorio la prohíbe.");

  t.innerHTML = `<div class="th"><span>VIDA ${pad2(numOf(v.id))} / 32</span><span>${eje.toUpperCase()}</span></div><div class="tb"><div class="tags"><span class="tag solid">${LVLN[ev.nivel]}</span>${bar ? `<span class="tag">Barrera ${BARR[bar] || bar}</span>` : ""}</div><h3>${v.nombre}</h3>${lines.length ? `<p>${lines.join("<br>")}</p>` : ""}</div>`;
  t.classList.add("on");
  const w = t.offsetWidth, h = t.offsetHeight; let x = e.clientX + 18, y = e.clientY + 18;
  if (x + w > innerWidth - 8) x = e.clientX - w - 18;
  if (y + h > innerHeight - 8) y = e.clientY - h - 18;
  t.style.left = Math.max(8, x) + "px"; t.style.top = Math.max(8, y) + "px";
}
function tipHide(){ const t = $("#tip"); if (t) t.classList.remove("on"); }
/* dibuja el mapa y recuerda las opciones para poder redibujarlo al resaltar una región */
function drawMapOn(cv, opts){
  cv._opts = opts;
  return VidasMapa.renderMap(cv, Object.assign({}, opts, {sel: cv._sel || null}));
}
/* hover como en tu zip: la región bajo el cursor se queda a todo color y el resto se apaga; el panel cuenta qué vida es */
function hoverMap(cv){
  tipInit();
  const setSel = id => { if ((cv._sel || null) === id) return; cv._sel = id; if (cv._opts) VidasMapa.renderMap(cv, Object.assign({}, cv._opts, {sel: id})); };
  cv.addEventListener("pointermove", e => {
    if (e.pointerType === "touch") return;
    const id = VidasMapa.pick(cv, e), st = cv._st;
    if (!id || !st){ setSel(null); return tipHide(); }
    setSel(id);
    tipShow(cv._st.layout.vidas.find(x => x.id === id), cv._st.evs[id], e);
  });
  cv.addEventListener("click", e => {          // en pantallas táctiles: tocar una mancha la fija
    const id = VidasMapa.pick(cv, e); cv._sel = null; setSel(id);
    if (id) tipShow(cv._st.layout.vidas.find(x => x.id === id), cv._st.evs[id], e); else tipHide();
  });
  cv.addEventListener("pointerleave", e => { if (e.pointerType !== "touch"){ setSel(null); tipHide(); } });
}

/* muestra de textura (base o barrera) como imagen */
function swatchURL(kind, key, size){
  const c = document.createElement("canvas"); c.width = c.height = size || 168;
  kind === "base" ? VidasMapa.swatchBase(c, key) : VidasMapa.swatchBarrier(c, key);
  return c.toDataURL();
}

/* descargar la imagen del mapa como PNG (con el color de fondo de la web) */
function downloadCanvas(cv, name){
  const o = document.createElement("canvas"), pad = Math.round(cv.width * 0.04);
  o.width = cv.width + pad * 2; o.height = cv.height + pad * 2;
  const c = o.getContext("2d"); c.fillStyle = "#f4f2ee"; c.fillRect(0, 0, o.width, o.height); c.drawImage(cv, pad, pad);
  o.toBlob(b => {
    const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = (name || "vidas") + ".png";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, "image/png");
}
