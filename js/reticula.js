/**
 * RETÍCULA ALEATORIA DE «VIDAS»
 * ------------------------------------------------------------------
 * Reglas que cumple siempre:
 *  - Hay 32 vidas. Cada una ocupa un bloque de 3x3 celdas.
 *  - Los bloques están alineados a múltiplos de 3 (para aplicar texturas por bloque).
 *  - Las vidas de un mismo eje (categoría) forman un grupo conectado (comparten lados).
 *  - Todo cabe dentro de un cuadrado de (n x n) bloques  =  (3n x 3n) celdas.
 *  - Solo devuelve POSICIONES (sin colores ni dibujo): las texturas las aplicas tú.
 *  - Es aleatorio, pero reproducible: misma semilla = misma retícula.
 *
 * Uso en Node:      node vidas_reticula.js 2026          (imprime el JSON)
 * Uso en navegador: <script src="vidas_reticula.js"></script>
 *                   const r = VidasReticula.generarReticula({ semilla: 2026 });
 */

const TAM_BLOQUE = 3; // celdas por lado de cada vida

const CATEGORIAS = [
  { id: "EST", nombre: "Estudios", vidas: [
    ["EST01", "Acceder a la educación primaria y secundaria"],
    ["EST02", "Acceder a la universidad"],
    ["EST03", "Estudiar carreras con costes elevados"],
    ["EST04", "Estudiar en otro país"],
    ["EST05", "Acceder a la educación teniendo una discapacidad"],
    ["EST06", "Elegir libremente la carrera que quieras"] ] },
  { id: "FAM", nombre: "Familia", vidas: [
    ["FAM01", "Casarte con quien quieras"],
    ["FAM02", "Elegir no casarte"],
    ["FAM03", "Divorciarte"],
    ["FAM04", "Adoptar"],
    ["FAM05", "Tener hijos o decidir no tenerlos"],
    ["FAM06", "Conseguir que tu familia sea reconocida legalmente"] ] },
  { id: "VID", nombre: "Vida", vidas: [
    ["VID01", "Acceder a una vivienda"],
    ["VID02", "Tener acceso a alimentos y agua"],
    ["VID03", "Acceder a una sanidad de calidad"],
    ["VID04", "Decidir sobre tu propio cuerpo, incluyendo el aborto y la anticoncepción"],
    ["VID05", "Aceptar tratamientos médicos sin que las creencias religiosas o el entorno lo impidan"],
    ["VID06", "Poder escapar de situaciones de violencia o de un matrimonio forzado"] ] },
  { id: "MOV", nombre: "Movimiento y fronteras", vidas: [
    ["MOV01", "Viajar sin necesidad de visado"],
    ["MOV02", "Emigrar a otro país"],
    ["MOV03", "Solicitar asilo"],
    ["MOV04", "Residir legalmente en otro país"] ] },
  { id: "VOZ", nombre: "Voz y derechos", vidas: [
    ["VOZ01", "Tener derecho a voto"],
    ["VOZ02", "Poder presentarte a un cargo público"],
    ["VOZ03", "Expresarte libremente y sin miedo"],
    ["VOZ04", "Participar en manifestaciones"],
    ["VOZ05", "Acceder a la justicia y recibir un trato justo"],
    ["VOZ06", "Poder vivir libremente tu religión o decidir no tener ninguna"] ] },
  { id: "DIN", nombre: "Dinero y propiedad", vidas: [
    ["DIN01", "Abrir una cuenta bancaria"],
    ["DIN02", "Solicitar un crédito"],
    ["DIN03", "Heredar bienes"],
    ["DIN04", "Ser propietario o propietaria de una vivienda o terreno"] ] },
];

const VECINOS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Generador pseudoaleatorio con semilla (mulberry32)
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function barajar(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function elegirPonderado(items, pesos, rng) {
  let total = 0; for (const p of pesos) total += p;
  let x = rng() * total;
  for (let i = 0; i < items.length; i++) { x -= pesos[i]; if (x <= 0) return items[i]; }
  return items[items.length - 1];
}

// Un intento de colocación. Devuelve null si algún grupo se queda sin sitio.
function intentar(rng, n) {
  const dentro = (c, r) => c >= 0 && r >= 0 && c < n && r < n;
  const rejilla = Array.from({ length: n }, () => Array(n).fill(null)); // rejilla[fila][col]
  const ocupados = [];
  const colocadas = []; // { cat, vida, c, r }

  for (const cat of barajar(CATEGORIAS, rng)) {
    const k = cat.vidas.length;
    // 1) bloque inicial: el primero cerca del centro, los demás tocando lo ya colocado
    let inicio;
    if (ocupados.length === 0) {
      const m = Math.floor(n / 2);
      inicio = [m + Math.floor(rng() * 3) - 1, m + Math.floor(rng() * 3) - 1];
    } else {
      const cand = [];
      for (const [c, r] of ocupados) for (const [dc, dr] of VECINOS) {
        const cc = c + dc, rr = r + dr;
        if (dentro(cc, rr) && rejilla[rr][cc] === null) cand.push([cc, rr]);
      }
      if (!cand.length) return null;
      inicio = cand[Math.floor(rng() * cand.length)];
    }
    const grupo = [inicio];
    rejilla[inicio[1]][inicio[0]] = cat.id;

    // 2) crecer el grupo añadiendo bloques vecinos (más probable donde hay más contacto)
    while (grupo.length < k) {
      const frontera = new Map();
      for (const [c, r] of grupo) for (const [dc, dr] of VECINOS) {
        const cc = c + dc, rr = r + dr;
        if (dentro(cc, rr) && rejilla[rr][cc] === null) {
          const key = rr * n + cc;
          frontera.set(key, (frontera.get(key) || 0) + 1);
        }
      }
      if (!frontera.size) return null;
      const keys = [...frontera.keys()];
      const pesos = keys.map(key => 1 + frontera.get(key) * frontera.get(key) * 0.6);
      const key = elegirPonderado(keys, pesos, rng);
      const bloque = [key % n, Math.floor(key / n)];
      grupo.push(bloque);
      rejilla[bloque[1]][bloque[0]] = cat.id;
    }

    // 3) repartir las vidas del eje al azar entre los bloques del grupo
    const vidas = barajar(cat.vidas, rng);
    grupo.forEach(([c, r], i) => { colocadas.push({ cat, vida: vidas[i], c, r }); ocupados.push([c, r]); });
  }

  // 4) centrar el conjunto dentro del cuadrado
  let minC = n, maxC = 0, minR = n, maxR = 0;
  for (const b of colocadas) { minC = Math.min(minC, b.c); maxC = Math.max(maxC, b.c); minR = Math.min(minR, b.r); maxR = Math.max(maxR, b.r); }
  const dx = Math.floor((n - (maxC - minC + 1)) / 2) - minC;
  const dy = Math.floor((n - (maxR - minR + 1)) / 2) - minR;
  for (const b of colocadas) { b.c += dx; b.r += dy; }
  return colocadas;
}

/**
 * Genera la retícula.
 * @param {object} o
 * @param {number} o.semilla  Misma semilla = misma retícula.
 * @param {number} o.n        Lado del cuadrado en bloques (por defecto 10 -> 30x30 celdas).
 */
function generarReticula({ semilla = 1, n = 10, maxIntentos = 2000 } = {}) {
  for (let intento = 1; intento <= maxIntentos; intento++) {
    const rng = mulberry32((Math.imul(semilla, 1000003) + intento) >>> 0);
    const colocadas = intentar(rng, n);
    if (!colocadas) continue;
    const layout = {
      semilla, intento,
      bloquesPorLado: n,
      tamBloque: TAM_BLOQUE,
      celdasPorLado: n * TAM_BLOQUE,
      categorias: CATEGORIAS.map(({ id, nombre }) => ({ id, nombre })),
      vidas: colocadas
        .map(({ cat, vida, c, r }) => ({
          id: vida[0], nombre: vida[1], categoria: cat.id,
          bloque: { col: c, fila: r },
          celda: { x: c * TAM_BLOQUE, y: r * TAM_BLOQUE, ancho: TAM_BLOQUE, alto: TAM_BLOQUE },
        }))
        .sort((a, b) => a.id.localeCompare(b.id)),
    };
    return layout;
  }
  throw new Error("No se encontró una colocación válida; prueba con un n mayor.");
}

/** Comprueba todas las reglas. Devuelve una lista de errores (vacía si todo va bien). */
function verificar(layout) {
  const errores = [];
  const total = CATEGORIAS.reduce((s, c) => s + c.vidas.length, 0);
  const lado = layout.celdasPorLado;
  if (layout.vidas.length !== total) errores.push(`Hay ${layout.vidas.length} vidas y deberían ser ${total}`);
  if (new Set(layout.vidas.map(v => v.id)).size !== layout.vidas.length) errores.push("Hay vidas repetidas");
  const ocupa = new Map();
  for (const v of layout.vidas) {
    const { x, y, ancho, alto } = v.celda;
    if (ancho !== 3 || alto !== 3) errores.push(`${v.id}: no es 3x3`);
    if (x % 3 || y % 3) errores.push(`${v.id}: no está alineada a la cuadrícula de 3`);
    if (x < 0 || y < 0 || x + ancho > lado || y + alto > lado) errores.push(`${v.id}: fuera del cuadrado`);
    const k = `${v.bloque.col},${v.bloque.fila}`;
    if (ocupa.has(k)) errores.push(`${v.id} se solapa con ${ocupa.get(k)}`);
    ocupa.set(k, v.id);
  }
  for (const cat of CATEGORIAS) {
    const bl = layout.vidas.filter(v => v.categoria === cat.id).map(v => [v.bloque.col, v.bloque.fila]);
    if (bl.length !== cat.vidas.length) { errores.push(`${cat.id}: faltan vidas`); continue; }
    const set = new Set(bl.map(([c, r]) => `${c},${r}`));
    const visto = new Set([`${bl[0][0]},${bl[0][1]}`]); const pila = [bl[0]];
    while (pila.length) {
      const [c, r] = pila.pop();
      for (const [dc, dr] of VECINOS) {
        const k = `${c + dc},${r + dr}`;
        if (set.has(k) && !visto.has(k)) { visto.add(k); pila.push([c + dc, r + dr]); }
      }
    }
    if (visto.size !== bl.length) errores.push(`${cat.id}: el grupo no está conectado`);
  }
  return errores;
}

const API = { generarReticula, verificar, CATEGORIAS, TAM_BLOQUE };
if (typeof module !== "undefined" && module.exports) module.exports = API;
if (typeof window !== "undefined") window.VidasReticula = API;

// Línea de comandos: node vidas_reticula.js 2026
if (typeof require !== "undefined" && require.main === module) {
  const semilla = parseInt(process.argv[2] || "1", 10);
  const layout = generarReticula({ semilla });
  const err = verificar(layout);
  if (err.length) { console.error(err.join("\n")); process.exit(1); }
  console.log(JSON.stringify(layout, null, 2));
}
