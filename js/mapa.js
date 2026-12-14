/* =====================================================================
   MOTOR DEL MAPA «VIDAS» — basado en tu index.html (retícula + texturas)
   Uso:
     VidasMapa.setData(datos)                      // datos.json ya cargado
     VidasMapa.renderMap(canvas, {pais, profile, seed, sel, showIds, width})
        → {cnt:{f,d,i,p,s}, total, evs}            // dibuja y devuelve los recuentos
     VidasMapa.pick(canvas, evento)                 // id de la vida bajo el cursor
   ===================================================================== */
const VidasMapa = (() => {
let D = null, idx = {};
let profile = {}, pais = "UG", seed = 2026, layout = null, sel = null, showIds = false, grid = null;
const LAYOUTS = {};
const layoutFor = s => LAYOUTS[s] || (LAYOUTS[s] = VidasReticula.generarReticula({semilla: s, n: 7}));
function setData(d){ D = d; idx = {}; for (const m of D.mods){ const k = m[0]+"|"+m[1]; (idx[k] = idx[k] || []).push(m); } }

const COND = [
  {k:"Género", ref:"Hombre", opts:["Hombre","Mujer","No binario"], label:"Género", sample:"Mujer"},
  {k:"Orientación sexual", ref:"Heterosexual", opts:["Heterosexual","LGBTQ+"], label:"Orientación sexual", sample:"LGBTQ+"},
  {k:"Situación económica familiar", ref:"Recursos medios", opts:["Recursos bajos","Recursos medios","Recursos altos"], label:"Situación económica familiar", sample:"Recursos bajos"},
  {k:"Contactos en el entorno", ref:"Algunos contactos", opts:["Pocos contactos","Algunos contactos","Muchos contactos"], label:"Contactos en el entorno", sample:"Pocos contactos"},
  {k:"Discapacidad", ref:"Sin discapacidad", opts:["Sin discapacidad","Discapacidad leve","Discapacidad importante"], label:"Discapacidad", sample:"Discapacidad importante"},
  {k:"Pertenencia a una minoría discriminada", ref:"No pertenece", opts:["No pertenece","Pertenece"], label:"Pertenencia a una minoría discriminada", sample:"Pertenece"},
  {k:"Situación legal", ref:"Ciudadanía nacional", opts:["Ciudadanía nacional","Residencia legal","Situación irregular"], label:"Situación legal", sample:"Situación irregular"},
  {k:"Entorno rural o urbano", ref:"Urbano", opts:["Urbano","Rural"], label:"Entorno rural o urbano", sample:"Rural"},
  {k:"Influencia de la religión en el entorno", ref:"Influencia media", opts:["Influencia baja","Influencia media","Influencia alta"], label:"Influencia de la religión en el entorno", sample:"Influencia alta"}
];
const NIV = {
  f:{n:"Fácil", d:"Píxeles blancos con contorno"},
  d:{n:"Difícil", d:"Manchas de píxeles grises"},
  i:{n:"Casi imposible", d:"Manchas de píxeles negros"},
  p:{n:"Prohibida por ley", d:"Negro, igual que casi imposible"},
  s:{n:"Sin datos", d:"Sin píxeles"}
};
const C = {lightgray:"#BDBDBD", ink:"#0C0C0C", paper:"#E4E3DC", white:"#FFFFFF", gray:"#7B7B7B", orange:"#FF5A1F", faint:"#BDBCB4"};
const BP = 6;                       // píxeles por lado de cada bloque de vida
const PX = 16;                      // tamaño de cada píxel en el lienzo

function hash(s){ let h = 2166136261>>>0; for (let i=0;i<s.length;i++){ h ^= s.charCodeAt(i); h = Math.imul(h,16777619); } return h>>>0; }
function rngOf(s){ let a = hash(String(s)); return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a>>>15, 1|a); t = t + Math.imul(t ^ t>>>7, 61|t) ^ t; return ((t ^ t>>>14)>>>0)/4294967296; }; }
function noise2(tag, cell){
  const r = rngOf(tag), n = 40, L = []; for (let i=0;i<n*n;i++) L.push(r());
  const sm = t => t*t*(3-2*t);
  return (x,y)=>{ const gx = x/cell, gy = y/cell, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = sm(gx-x0), fy = sm(gy-y0);
    const g = (i,j)=>L[((j%n+n)%n)*n+((i%n+n)%n)];
    return (g(x0,y0)*(1-fx)+g(x0+1,y0)*fx)*(1-fy) + (g(x0,y0+1)*(1-fx)+g(x0+1,y0+1)*fx)*fy; };
}

function evalVida(pid, vid){
  const base = D.base[pid] ? D.base[pid][vid] : undefined;
  const ms = (idx[pid+"|"+vid] || []).filter(m => profile[m[2]] === m[3]);
  const proh = ms.some(m => m[5] === 1);
  const suma = ms.reduce((a,m)=>a+m[4],0);
  let nivel = "s", score = null;
  if (proh) nivel = "p";
  else if (base != null){ score = base + suma; nivel = score >= 3 ? "f" : score === 2 ? "d" : "i"; }
  return {base, ms, suma, score, nivel};
}

/* ---------- mosaico ---------- */
function drawMap(ctx, map, N, s, ox, oy, soft){
  /* Todos los píxeles miden lo mismo. El blanco solo lleva contorno en el borde del conjunto, no en cada píxel. */
  const at = (x,y)=> (x<0||y<0||x>=N||y>=N) ? null : map[y*N+x];
  for (let y=0;y<N;y++) for (let x=0;x<N;x++){
    const l = at(x,y); if (!l) continue;
    ctx.fillStyle = l==="f" ? C.white : l==="d" ? C.gray : C.ink;
    ctx.fillRect(ox+x*s, oy+y*s, s, s);
  }
  const lw = soft ? Math.max(1, Math.round(s/14)) : Math.max(1, Math.round(s/5));
  ctx.fillStyle = soft ? C.lightgray : C.ink;
  for (let y=0;y<N;y++) for (let x=0;x<N;x++){
    if (at(x,y) !== "f") continue;
    const px = ox+x*s, py = oy+y*s;
    if (at(x,y-1) !== "f") ctx.fillRect(px, py, s, lw);
    if (at(x,y+1) !== "f") ctx.fillRect(px, py+s-lw, s, lw);
    if (at(x-1,y) !== "f") ctx.fillRect(px, py, lw, s);
    if (at(x+1,y) !== "f") ctx.fillRect(px+s-lw, py, lw, s);
    for (const [dx,dy] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
      if (at(x+dx,y+dy) !== "f" && at(x+dx,y) === "f" && at(x,y+dy) === "f")
        ctx.fillRect(dx<0 ? px : px+s-lw, dy<0 ? py : py+s-lw, lw, lw);
    }
  }
}
function buildField(){
  const N = layout.bloquesPorLado*BP, dxA = noise2(seed+"a",7), dxB = noise2(seed+"b",3.5), dyA = noise2(seed+"c",7), dyB = noise2(seed+"d",3.5);
  const rnd = rngOf("px"+seed), F = [];
  for (let y=0;y<N;y++) for (let x=0;x<N;x++){
    const r1 = rnd(), r2 = rnd(), r3 = rnd(), r4 = rnd();
    const sx = x+0.5 + (dxA(x,y)-0.5)*9 + (dxB(x,y)-0.5)*3.5 + (r1-0.5)*1.2;
    const sy = y+0.5 + (dyA(x,y)-0.5)*9 + (dyB(x,y)-0.5)*3.5 + (r2-0.5)*1.2;
    const bc = Math.floor(sx/BP), br = Math.floor(sy/BP);
    const life = (bc>=0 && br>=0 && bc<layout.bloquesPorLado && br<layout.bloquesPorLado) ? grid[br][bc] : null;
    F.push({x, y, life, hole: r3 < 0.045, stray: r4, r: r1});
  }
  return F;
}

function renderMap(cv, o){
  o = o || {}; pais = o.pais; profile = o.profile; showIds = !!o.showIds; sel = o.sel || null;
  if (o.seed !== seed || !layout){ seed = o.seed; layout = layoutFor(seed); }
  const ctx = cv.getContext("2d");
  grid = Array.from({length:layout.bloquesPorLado}, ()=>Array(layout.bloquesPorLado).fill(null));
  const cnt = {f:0,d:0,i:0,p:0,s:0};
  layout.vidas.forEach(v=>{ v._ev = evalVida(pais, v.id); cnt[v._ev.nivel]++; grid[v.bloque.fila][v.bloque.col] = v; });
  if (!layout._F || layout._Fseed !== seed){ layout._F = buildField(); layout._Fseed = seed; }
  const N = layout.bloquesPorLado*BP, map = new Array(N*N).fill(null);
    for (const q of layout._F){
    if (!q.life) continue;
    let lvl = q.life._ev.nivel; if (lvl === "s") continue; if (lvl === "p") lvl = "i";
    map[q.y*N+q.x] = lvl;
  }
  // sin píxeles sueltos: un píxel aislado toma el nivel que más rodea, o desaparece si no tiene vecinos
  for (let pass=0; pass<2; pass++){
    const prev = map.slice();
    for (let y=0;y<N;y++) for (let x=0;x<N;x++){
      const l = prev[y*N+x];
      if (!l){ // hueco de un solo píxel rodeado por el mismo nivel: se rellena
        const w = [[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>{ const a=x+dx, b=y+dy; return (a<0||b<0||a>=N||b>=N) ? null : prev[b*N+a]; });
        const f = w.filter(Boolean); if (f.length>=3 && f.every(v=>v===f[0]) && layout._F[y*N+x].life) map[y*N+x] = f[0];
        continue;
      }
      const nb = [[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>{ const a=x+dx, b=y+dy; return (a<0||b<0||a>=N||b>=N) ? null : prev[b*N+a]; }).filter(Boolean);
      if (nb.filter(v=>v===l).length > 0) continue;
      if (!nb.length){ map[y*N+x] = null; continue; }
      const c = {}; nb.forEach(v=>c[v]=(c[v]||0)+1);
      map[y*N+x] = Object.keys(c).sort((a,b)=>c[b]-c[a])[0];
    }
  }
  let x0 = N, y0 = N, x1 = -1, y1 = -1;
  for (let i=0;i<map.length;i++) if (map[i]){ const x = i%N, y = (i-x)/N; if (x<x0) x0=x; if (x>x1) x1=x; if (y<y0) y0=y; if (y>y1) y1=y; }
  x0 = Math.max(0,x0-1); y0 = Math.max(0,y0-1); x1 = Math.min(N-1,x1+1); y1 = Math.min(N-1,y1+1);
  layout._crop = {x0, y0, w:x1-x0+1, h:y1-y0+1};
  const dpr = window.devicePixelRatio || 1, avail = Math.max(120, o.width || cv.parentElement.clientWidth);
  const S = Math.max(2, Math.floor(avail*dpr/layout._crop.w));      // lado entero de cada píxel, en píxeles de pantalla
  cv.width = layout._crop.w*S; cv.height = layout._crop.h*S;
  cv.style.width = cv.width/dpr + "px"; cv.style.height = cv.height/dpr + "px";
  if (!o.clear){ ctx.fillStyle = C.paper; ctx.fillRect(0,0,cv.width,cv.height); } else ctx.clearRect(0,0,cv.width,cv.height);
  drawMap(ctx, map, N, S, -x0*S, -y0*S, !!o.soft);
  overlays(ctx, map, N, S, x0, y0, x1, y1);
  if (sel){
    ctx.fillStyle = o.clear ? "rgba(244,242,238,0.58)" : "rgba(228,227,220,0.62)";
    for (const q of layout._F) if (q.life && q.life.id !== sel && q.x>=x0 && q.x<=x1 && q.y>=y0 && q.y<=y1) ctx.fillRect((q.x-x0)*S, (q.y-y0)*S, S, S);
  }
  if (showIds){
    ctx.font = "700 "+Math.round(12*dpr)+"px 'Space Mono',monospace"; ctx.textBaseline = "middle"; ctx.textAlign = "center";
    layout.vidas.forEach(v=>{ const cx = (v.bloque.col+0.5)*BP*S - layout._crop.x0*S, cy = (v.bloque.fila+0.5)*BP*S - layout._crop.y0*S, w = ctx.measureText(v.id).width+8*dpr;
      ctx.fillStyle = C.paper; ctx.fillRect(cx-w/2, cy-9*dpr, w, 18*dpr); ctx.fillStyle = C.ink; ctx.fillText(v.id, cx, cy); });
  }
  const evs = {}; layout.vidas.forEach(v=>{ evs[v.id] = v._ev; });
  cv._st = {layout, evs, crop: layout._crop, N, pais};
  return {cnt, total: layout.vidas.length, evs, layout};
}

function swatch(c, n){
  const x = c.getContext("2d"), s = c.width/BP, r = rngOf("sw"+n), m = [];
  x.fillStyle = C.paper; x.fillRect(0,0,c.width,c.height);
  for (let j=0;j<BP;j++) for (let i=0;i<BP;i++){
    const d = Math.hypot(i-2.5, j-2.5); m.push(r() < 0.97 - d*0.1 ? (n==="p" ? "i" : n) : null);
  }
  drawMap(x, m, BP, s, 0, 0);
}


/* ---------- tramas de barreras (encima del mosaico) ---------- */
function neck(ctx, p, q, R, h){
  /* Cuello curvo entre dos círculos: se estrecha en el centro y se ensancha al llegar a cada círculo. */
  const dx = q.x-p.x, dy = q.y-p.y, L = Math.hypot(dx,dy), ux = dx/L, uy = dy/L, nx = -uy, ny = ux;
  const a = 0.8*R, al = 0.6*R, c = 2*h - a, mx = (p.x+q.x)/2, my = (p.y+q.y)/2;
  const P = (cx,cy,s,n)=>[cx+ux*s+nx*n, cy+uy*s+ny*n];
  const [a1x,a1y] = P(p.x,p.y, al, a), [a2x,a2y] = P(q.x,q.y,-al, a), [b1x,b1y] = P(q.x,q.y,-al,-a), [b2x,b2y] = P(p.x,p.y, al,-a);
  ctx.beginPath(); ctx.moveTo(a1x,a1y);
  ctx.quadraticCurveTo(mx+nx*c, my+ny*c, a2x,a2y);
  ctx.lineTo(b1x,b1y);
  ctx.quadraticCurveTo(mx-nx*c, my-ny*c, b2x,b2y);
  ctx.closePath(); ctx.fill();
}
function drawAnillos(ctx, o){
  /* Círculo con otro círculo dentro, sobre una retícula de 2,2 píxeles. Cuando dos están al lado, sus círculos exteriores se unen. */
  const {S, x0, y0, x1, y1, N, map, str} = o, d = 2.2, P = [0, 0.3, 0.5, 0.7], nz = noise2(seed+"anillos", 3.2);
  const R = 1.35*S, lw = Math.max(1.5, S*0.15), pts = new Map();
  const ox = -x0*S, oy = -y0*S;
  for (let j=Math.floor(y0/d); j<=Math.floor(y1/d); j++) for (let i=Math.floor(x0/d); i<=Math.floor(x1/d); i++){
    const cx = (i+0.5)*d, cy = (j+0.5)*d, px = Math.floor(cx), py = Math.floor(cy);
    if (px<0 || py<0 || px>=N || py>=N) continue;
    const s = str[py*N+px], lv = map[py*N+px]; if (!s || !lv) continue;
    if (nz(i,j) < P[s]) pts.set(i+","+j, {i, j, x: ox+cx*S, y: oy+cy*S, lv});
  }
  const line = lv => lv==="f" ? C.ink : C.white, bg = lv => lv==="f" ? C.white : lv==="d" ? C.gray : C.ink;
  const links = [];
  for (const p of pts.values()) for (const [di,dj] of [[1,0],[0,1]]){ const q = pts.get((p.i+di)+","+(p.j+dj)); if (q && q.lv===p.lv) links.push([p,q]); }
  // 1) contorno fino de cada forma unida: se dibuja en una capa aparte y se vacía por dentro,
  //    así no se pinta nada sobre los píxeles de la base
  for (const col of [C.ink, C.white]){
    const mine = [...pts.values()].filter(p=>line(p.lv)===col); if (!mine.length) continue;
    const off = document.createElement("canvas"); off.width = ctx.canvas.width; off.height = ctx.canvas.height;
    const oc = off.getContext("2d"); oc.fillStyle = col;
    for (const p of mine){ oc.beginPath(); oc.arc(p.x, p.y, R+lw/2, 0, Math.PI*2); oc.fill(); }
    for (const [p,q] of links) if (line(p.lv)===col) neck(oc, p, q, R+lw/2, 0.55*R+lw/2);
    oc.globalCompositeOperation = "destination-out";
    for (const p of mine){ oc.beginPath(); oc.arc(p.x, p.y, R-lw/2, 0, Math.PI*2); oc.fill(); }
    for (const [p,q] of links) if (line(p.lv)===col) neck(oc, p, q, R-lw/2, 0.55*R-lw/2);
    ctx.drawImage(off, 0, 0);
  }
  // 3) anillos pequeños dentro, sueltos (no se unen entre sí)
  const r = R*0.2; ctx.lineWidth = lw;
  for (const p of pts.values()){ ctx.strokeStyle = line(p.lv); ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI*2); ctx.stroke(); }
}
const colGris = () => C.lightgray;
function lineas(ctx, o, cfg){
  /* Rayas cortas, todas con el mismo ángulo y colocadas seguidas, en filas. Más fuerza de barrera = más filas. */
  const {S, x0, y0, x1, y1, N, map, str} = o, {ang:A, colW, rowH, len:L, lw:LW, color} = cfg, ang = A*Math.PI/180;
  const len = L*S, lw = Math.max(1.5, LW*S), ox = -x0*S, oy = -y0*S, dx = Math.sin(ang)*len/2, dy = Math.cos(ang)*len/2;
  ctx.lineWidth = lw; ctx.lineCap = "butt";
  for (let j=Math.floor(y0/rowH); j<=Math.floor(y1/rowH); j++) for (let i=Math.floor(x0/colW)-1; i<=Math.floor(x1/colW); i++){
    const cx = (i+0.5)*colW + (j%2 ? colW/2 : 0), cy = (j+0.5)*rowH, px = Math.floor(cx), py = Math.floor(cy);
    if (px<0 || py<0 || px>=N || py>=N) continue;
    const s = str[py*N+px]; if (!s || !map[py*N+px]) continue;
    if (s === 1 && j%3 !== 0) continue;
    if (s === 2 && j%3 === 2) continue;
    const X = ox+cx*S, Y = oy+cy*S;
    ctx.strokeStyle = color(map[py*N+px]);
    ctx.beginPath(); ctx.moveTo(X-dx, Y+dy); ctx.lineTo(X+dx, Y-dy); ctx.stroke();
  }
}
function drawRayas(ctx, o){ lineas(ctx, o, {ang:20, colW:0.85, rowH:1.4, len:1.2, lw:0.17, color:colGris}); }

function reticula(o, d, P, escalonada, tag, fn){
  /* Recorre una retícula de celdas de d píxeles; en cada una con barrera decide al azar si dibuja y llama a fn. */
  const {S, x0, y0, x1, y1, N, map, str} = o, ox = -x0*S, oy = -y0*S;
  for (let j=Math.floor(y0/d); j<=Math.floor(y1/d); j++) for (let i=Math.floor(x0/d)-1; i<=Math.floor(x1/d); i++){
    const cx = (i+0.5)*d + (escalonada && j%2 ? d/2 : 0), cy = (j+0.5)*d, px = Math.floor(cx), py = Math.floor(cy);
    if (px<0 || py<0 || px>=N || py>=N) continue;
    const s = str[py*N+px]; if (!s || !map[py*N+px]) continue;
    const r = rngOf(tag+i+","+j); if (r() >= P[s]) continue;
    fn(ox+cx*S, oy+cy*S, map[py*N+px], r);
  }
}
function drawCruces(ctx, o){
  /* Cruces infladas, giradas 45°: brazos gruesos con puntas redondeadas. Blancas, y negras donde la base es blanca. */
  const S = o.S, a = 0.4*S, w = Math.max(3, 0.46*S);
  ctx.lineCap = "round"; ctx.lineWidth = w;
  reticula(o, 1.55, [0, 0.6, 0.82, 1], true, "cr", (x,y,lv)=>{
    ctx.strokeStyle = lv==="f" ? C.ink : C.white;
    ctx.beginPath(); ctx.moveTo(x-a, y-a); ctx.lineTo(x+a, y+a); ctx.moveTo(x+a, y-a); ctx.lineTo(x-a, y+a); ctx.stroke();
  });
}
function drawBarras(ctx, o){
  /* Barras redondeadas en filas, de largo variable y con huecos al azar. En gris claro. */
  const {S, x0, y0, x1, y1, N, map, str} = o, rowH = 0.95, u = 0.45, h = 0.56*rowH*S, P = [0, 0.7, 0.88, 1];
  ctx.lineCap = "round"; ctx.lineWidth = h;
  const nU = Math.ceil(N/u)+2;
  for (let j=Math.floor(y0/rowH); j<=Math.floor(y1/rowH); j++){
    const cy = (j+0.5)*rowH, py = Math.floor(cy); if (py<0 || py>=N) continue;
    const r = rngOf("br"+j), Y = -y0*S + cy*S;
    let k = 0;
    while (k < nU){
      k += 1 + Math.floor(r()*3);
      const len = 2 + Math.floor(r()*6), keep = r(), end = Math.min(nU, k+len);
      let run = null;
      const flush = ()=>{ if (!run) return;
        const xs = -x0*S + run.a*u*S + h/2, xe = -x0*S + (run.b+1)*u*S - h/2;
        ctx.strokeStyle = run.col; ctx.beginPath(); ctx.moveTo(xs, Y); ctx.lineTo(Math.max(xs, xe), Y); ctx.stroke(); run = null; };
      for (let m=k; m<end; m++){
        const px = Math.floor((m+0.5)*u), ok = px>=0 && px<N && str[py*N+px] && map[py*N+px] && keep < P[str[py*N+px]];
        if (!ok){ flush(); continue; }
        const col = C.lightgray;
        if (run && run.col !== col) flush();
        if (!run) run = {a:m, b:m, col}; else run.b = m;
      }
      flush();
      k = end;
    }
  }
}
/* Qué tipo de barrera lleva qué trama. Cada modificador trae su tipo (m[6]). Para cambiar la asignación basta con mover la entrada. */
const TEXS = {
  "Legal": {nombre:"Legal", desc:"Leyes del territorio que prohíben o restringen la vida. Rayas cortas inclinadas 20°, en gris claro", draw: drawRayas, sw:"i"},
  "Económica": {nombre:"Económica", desc:"Falta de recursos. Barras redondeadas en filas, en gris claro", draw: drawBarras, sw:"i"},
  "Social": {nombre:"Social", desc:"Discriminación, falta de contactos, normas del entorno. Círculo con otro dentro; al juntarse, se unen", draw: drawAnillos},
  "Física o de acceso": {nombre:"Física o de acceso", desc:"Discapacidad, entorno rural, distancia a los servicios. Cruces infladas giradas, en blanco", draw: drawCruces, sw:"i"}
};
function overlays(ctx, map, N, S, x0, y0, x1, y1){
  for (const k of Object.keys(TEXS)){
    const str = new Uint8Array(N*N);
    for (const q of layout._F){
      if (!q.life || !map[q.y*N+q.x]) continue;
      const ms = q.life._ev.ms.filter(m=>m[6]===k); if (!ms.length) continue;
      str[q.y*N+q.x] = Math.min(3, Math.max(1, ...ms.map(m=>m[5] ? 3 : Math.abs(m[4]))));
    }
    TEXS[k].draw(ctx, {S, x0, y0, x1, y1, N, map, str});
  }
}


function pick(cv, e){
  const st = cv._st; if (!st) return null;
  const r = cv.getBoundingClientRect(), N = st.N, k = st.crop;
  const x = k.x0+Math.floor((e.clientX-r.left)/r.width*k.w), y = k.y0+Math.floor((e.clientY-r.top)/r.height*k.h);
  const q = st.layout._F[y*N+x]; return q && q.life && !q.hole ? q.life.id : null;
}
function swatchBase(c, n){ swatch(c, n); }
function swatchBarrier(c, k){
  const x = c.getContext("2d"), s = c.width/14;
  const sw = TEXS[k].sw || "d"; x.fillStyle = sw==="i" ? C.ink : C.gray; x.fillRect(0,0,c.width,c.height);
  seed = seed || 2026;
  TEXS[k].draw(x, {S:s, x0:0, y0:0, x1:13, y1:13, N:14, map:new Array(196).fill(sw), str:new Uint8Array(196).fill(3)});
}
const evalWith = (p, pr, vid) => { pais = p; profile = pr; return evalVida(p, vid); };
return { setData, renderMap, pick, swatchBase, swatchBarrier, evalVida: evalWith, COND, NIV, TEXS, C, layoutFor, get D(){ return D; } };
})();
