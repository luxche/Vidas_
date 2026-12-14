/* =====================================================================
   INTRO «VIDAS_» — los píxeles aparecen al azar y forman el texto.
   Dura ~1,3 s (ver TIEMPOS): aparecen los píxeles, el texto se queda y se pasa a la web.
   Un clic, una tecla o prefers-reduced-motion la saltan.
   ===================================================================== */
(() => {
  /* ---- AJUSTES ---- */
  const TEXT_COLOR  = '#0a0a0a';   // píxeles del texto
  const STRAY_COLORS = ['#0a0a0a']; // píxeles sueltos: todos negros
  const PAPER       = '#f4f2ee';   // color de fondo de la intro
  const STRAY_DENSITY = 0.03;      // % de celdas con píxeles sueltos que parpadean
  const ONCE_PER_SESSION = false;  // true → solo se ve la primera vez por pestaña

  /* TIEMPOS (ms). El total es EXIT_END. */
  const T = {
    appearEnd: 650,    // los píxeles del texto aparecen entre 0 y este instante
    holdUntil: 1250,   // el texto completo se queda quieto hasta aquí y entonces se pasa a la web (sin desvanecer)
    exitStart: 1250,
    exitEnd:   1250,   // total ≈ 1,25 s
  };

  const root = document.documentElement;
  const splash = document.getElementById('splash');
  const cv = document.getElementById('splash-canvas');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function finish() {
    if (!splash.isConnected) return;
    cancelAnimationFrame(raf);
    splash.remove();
    root.classList.remove('intro');
    root.classList.add('ready');
    try { sessionStorage.setItem('vidas-intro', '1'); } catch (e) {}
  }

  let raf = 0;
  if (reduce || /[?&]skip=1/.test(location.search) || (ONCE_PER_SESSION && sessionStorage.getItem('vidas-intro'))) { finish(); return; }   // ?skip=1: vuelta atrás sin animación

  /* ---- letras en bitmap (5 filas) ---- */
  const GLYPH = {
    V: ['X...X', 'X...X', '.X.X.', '.X.X.', '..X..'],
    I: ['X', 'X', 'X', 'X', 'X'],
    D: ['XXX.', 'X..X', 'X..X', 'X..X', 'XXX.'],
    A: ['.XX.', 'X..X', 'XXXX', 'X..X', 'X..X'],
    S: ['.XXX', 'X...', '.XX.', '...X', 'XXX.'],
    _: ['....', '....', '....', '....', '....', 'XXXX'], // el guion bajo cae una fila más abajo
  };
  const WORD = 'VIDAS_';

  /* puntos (x,y) en unidades de celda, texto = 27 × 6 */
  const pts = [];
  let cx = 0;
  for (const ch of WORD) {
    const g = GLYPH[ch];
    g.forEach((row, y) => [...row].forEach((c, x) => { if (c === 'X') pts.push([cx + x, y]); }));
    cx += g[0].length + 1;
  }
  const TW = cx - 1, TH = 6;

  /* ---- cuadrícula ---- */
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  let W, H, u, cols, rows, ctx;
  const rnd = Math.random;

  const text = [];     // {x,y,t0,tx}  celdas del texto
  const stray = [];    // {x,y,t0,t1,col,tx}  píxeles sueltos
  let bgExit;          // instante en que cada celda de fondo se disuelve

  function setup() {
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    u = Math.max(8, Math.round(W / 84));                 // tamaño de celda = tamaño del píxel del texto
    cols = Math.ceil(W / u); rows = Math.ceil(H / u);

    const ox = Math.floor((cols - TW) / 2), oy = Math.floor((rows - TH) / 2);
    const taken = new Set();
    text.length = 0; stray.length = 0;
    pts.forEach(([x, y]) => {
      taken.add((oy + y) * cols + ox + x);
      text.push({
        x: ox + x, y: oy + y,
        t0: rnd() * T.appearEnd,                                             // aparece al azar
        tx: Infinity,                                                           // el texto no se desvanece: se queda hasta el corte
      });
    });

    // píxeles sueltos: solo en el entorno del texto (más raros cuanto más lejos), no por toda la pantalla
    const mx = 7, my = 4, strayArea = (TW + 2 * mx) * (TH + 2 * my), n = Math.round(strayArea * 0.07);
    for (let i = 0; i < n; i++) {
      const dx = (rnd() + rnd() - 1) * (TW / 2 + mx), dy = (rnd() + rnd() - 1) * (TH / 2 + my);   // más densos hacia el centro
      const x = Math.round(ox + TW / 2 + dx), y = Math.round(oy + TH / 2 + dy);
      if (x < 0 || y < 0 || x >= cols || y >= rows || taken.has(y * cols + x)) continue;
      const t0 = rnd() * (T.appearEnd - 150);
      stray.push({ x, y, t0, t1: t0 + 150 + rnd() * 400, col: STRAY_COLORS[(rnd() * STRAY_COLORS.length) | 0] });
    }

    // el fondo se «come» celda a celda
    bgExit = new Float32Array(cols * rows);
    for (let i = 0; i < bgExit.length; i++) bgExit[i] = Infinity;
  }

  let t0;
  function frame(now) {
    const t = now - t0;
    if (t >= T.exitEnd) { finish(); return; }

    ctx.clearRect(0, 0, W, H);
    // 1) fondo de papel
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, H);
    // 2) agujeros: las celdas ya disueltas dejan ver la web
    if (t >= T.exitStart) {
      for (let i = 0; i < bgExit.length; i++) {
        if (t >= bgExit[i]) ctx.clearRect((i % cols) * u, ((i / cols) | 0) * u, u, u);
      }
    }
    // 3) píxeles sueltos
    for (const s of stray) {
      if (t >= s.t0 && t < s.t1 && t < T.exitStart) { ctx.fillStyle = s.col; ctx.fillRect(s.x * u, s.y * u, u, u); }
    }
    // 4) texto: cada píxel entra al azar (negro)
    for (const c of text) {
      if (t < c.t0 || t >= c.tx) continue;
      ctx.fillStyle = TEXT_COLOR;
      ctx.fillRect(c.x * u, c.y * u, u, u);
    }
    raf = requestAnimationFrame(frame);
  }

  setup();
  splash.addEventListener('click', finish);
  addEventListener('keydown', finish, { once: true });
  addEventListener('resize', finish, { once: true });
  raf = requestAnimationFrame(now => { t0 = now; frame(now); });
})();
