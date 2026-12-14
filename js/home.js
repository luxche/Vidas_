/* Home: solo las texturas de las barreras (rayas inclinadas, barras, anillos con rombos, cruces), en gris claro sobre el fondo.
   Se dibujan con las funciones reales de VidasMapa. Cada zona es grande, con una forma irregular distinta (varias manchas
   unidas con bordes erosionados) y una textura (a veces dos). Aparecen, se desplazan despacio y se desvanecen;
   al volver lo hacen con otra forma y otra textura. */
(() => {
  const cv = document.getElementById("bg"), ctx = cv.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const T = VidasMapa.TEXS, KINDS = Object.keys(T), C = VidasMapa.C;
  const TINT = [208, 208, 202];              // gris claro de las texturas del diseño
  const COUNT = 6;
  let W, H, dpr, patches = [], raf = 0, counter = Math.floor(Math.random() * 1e6);

  function rng(seed){ let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* forma: unión de 2–4 manchas (elipses orgánicas o rectángulos) con bordes erosionados y huecos al azar */
  function shape(R, N){
    const m = new Uint8Array(N * N), blobs = [];
    const nb = 2 + Math.floor(R() * 3);
    for (let i = 0; i < nb; i++) blobs.push({
      cx: (.25 + R() * .5) * N, cy: (.25 + R() * .5) * N, rx: (.18 + R() * .3) * N, ry: (.14 + R() * .3) * N,
      rect: R() < .4, f1: 1 + R() * 3, f2: 2 + R() * 4, p1: R() * 6, p2: R() * 6, k: .15 + R() * .25
    });
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++){
      let ok = false;
      for (const b of blobs){
        const dx = (x + .5 - b.cx) / b.rx, dy = (y + .5 - b.cy) / b.ry, a = Math.atan2(dy, dx);
        const wob = 1 + b.k * Math.sin(a * b.f1 + b.p1) * .6 + b.k * Math.sin(a * b.f2 + b.p2) * .4;
        if (b.rect ? (Math.abs(dx) < wob * .95 && Math.abs(dy) < wob * .95) : Math.hypot(dx, dy) < wob * .88){ ok = true; break; }
      }
      if (ok && R() > .035) m[y * N + x] = 1;                       // huecos sueltos
    }
    // se quitan restos aislados y se come el borde un poco para que no sea tan regular
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++){
      if (!m[y * N + x]) continue;
      let nb2 = 0; for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < N && b < N && m[b * N + a]) nb2++; }
      if (nb2 === 0 || (nb2 === 1 && R() < .5)) m[y * N + x] = 0;
    }
    return m;
  }

  function makePatch(S0){
    const R = rng(++counter * 7919 + 13), N = 26 + Math.floor(R() * 13), S = Math.max(8, Math.round(S0 * (.85 + R() * .35)));
    const m = shape(R, N), map = new Array(N * N).fill(null);
    for (let i = 0; i < N * N; i++) if (m[i]) map[i] = "i";
    const k1 = KINDS[Math.floor(R() * KINDS.length)], k2 = R() < .3 ? KINDS[Math.floor(R() * KINDS.length)] : null;
    const sa = {x: R() * N, y: R() * N}, sb = {x: R() * N, y: R() * N};
    const strBy = {}; KINDS.forEach(k => strBy[k] = new Uint8Array(N * N));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++){
      if (!m[y * N + x]) continue;
      const useB = k2 && (Math.hypot(sb.x - x, sb.y - y) + (R() - .5) * 3 < Math.hypot(sa.x - x, sa.y - y));
      strBy[useB ? k2 : k1][y * N + x] = 3;
    }
    const cvp = document.createElement("canvas"); cvp.width = cvp.height = N * S; const c = cvp.getContext("2d", {willReadFrequently: true});
    c.fillStyle = C.ink;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (m[y * N + x]) c.fillRect(x * S, y * S, S, S);
    KINDS.forEach(k => { if (strBy[k].some(v => v)) T[k].draw(c, {S, x0: 0, y0: 0, x1: N - 1, y1: N - 1, N, map, str: strBy[k]}); });
    const img = c.getImageData(0, 0, cvp.width, cvp.height), d = img.data;
    for (let i = 0; i < d.length; i += 4){
      const lum = (d[i] + d[i + 1] + d[i + 2]) / 3, a = d[i + 3] / 255, k = Math.max(0, Math.min(1, (lum - 20) / 150));
      d[i] = TINT[0]; d[i + 1] = TINT[1]; d[i + 2] = TINT[2]; d[i + 3] = Math.round(255 * a * k);
    }
    c.putImageData(img, 0, 0);
    return {cvp, size: N * S, flip: R() < .5};
  }

  const SLOTS = [[.04, .12], [.62, .04], [.80, .50], [.30, .60], [.02, .62], [.56, .72]];
  function spawn(i, t){
    const S0 = Math.max(10, Math.round(Math.min(W, H) / 46)), R = rng(++counter * 31 + i), p = makePatch(S0);
    const sp = 4 + R() * 20, ang = R() * Math.PI * 2;
    patches[i] = {img: p.cvp, size: p.size, flip: p.flip,
      x: SLOTS[i % SLOTS.length][0] * W - p.size * .35 + (R() - .5) * 120, y: SLOTS[i % SLOTS.length][1] * H - p.size * .35 + (R() - .5) * 120,
      vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, born: t, life: 7 + R() * 9, peak: .7 + R() * .3};
  }
  function size(){
    dpr = Math.min(devicePixelRatio || 1, 2);
    const r = cv.getBoundingClientRect(); W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const t = performance.now() / 1000;
    for (let i = 0; i < COUNT; i++) spawn(i, t - Math.random() * 6);
    draw(t);
  }
  function draw(t){
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < patches.length; i++){
      let p = patches[i], age = t - p.born;
      if (age > p.life){ spawn(i, t); p = patches[i]; age = 0; }
      const k = reduce ? 1 : Math.min(1, Math.sin(Math.PI * age / p.life) * 2.2);
      ctx.globalAlpha = Math.max(0, k) * .5 * p.peak;
      const x = p.x + p.vx * age, y = p.y + p.vy * age;
      if (p.flip){ ctx.save(); ctx.translate(x + p.size, y); ctx.scale(-1, 1); ctx.drawImage(p.img, 0, 0, p.size, p.size); ctx.restore(); }
      else ctx.drawImage(p.img, x, y, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
  function loop(now){ draw(now / 1000); raf = requestAnimationFrame(loop); }
  addEventListener("resize", size); size();
  if (!reduce){ raf = requestAnimationFrame(loop); document.addEventListener("visibilitychange", () => { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(loop); }); }
})();
