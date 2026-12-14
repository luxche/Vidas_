/* Otras vidas: seis perfiles de ejemplo + la misma persona en dos territorios, con el mismo motor que el test.
   No hay frame de esta página en el diseño final; usa el mismo sistema (cabecera, pastillas, recuento, hover). */
(async () => {
  const d = await loadData(), ref = refProfile();
  const P = (o) => Object.assign({}, ref, o);
  const EJ = [
    {t:"Noruega · referencia",   pais:"NO", p:P({})},
    {t:"España · mujer, recursos bajos", pais:"ES", p:P({"Género":"Mujer", "Situación económica familiar":"Recursos bajos", "Contactos en el entorno":"Pocos contactos"})},
    {t:"España · situación irregular", pais:"ES", p:P({"Situación legal":"Situación irregular"})},
    {t:"India · mujer rural", pais:"IN", p:P({"Género":"Mujer", "Entorno rural o urbano":"Rural", "Situación económica familiar":"Recursos bajos"})},
    {t:"Uganda · persona LGBTQ+", pais:"UG", p:P({"Orientación sexual":"LGBTQ+"})},
    {t:"Afganistán · mujer", pais:"AF", p:P({"Género":"Mujer"})}
  ];
  const gal = $("#gal");
  gal.innerHTML = EJ.map((e, i) => `<article><div class="bar"><b>${pad2(i + 1)}</b><span>${d.paises.find(p => p[0] === e.pais)[1].toUpperCase()}</span></div><div class="gm"><canvas class="map" id="g${i}"></canvas></div><h3>${e.t}</h3><div class="ct" id="c${i}"></div></article>`).join("");
  function drawAll(){
    const w = Math.max(220, Math.floor((gal.clientWidth - 64) / (innerWidth > 900 ? 3 : 1)) - 76);
    EJ.forEach((e, i) => {
      const cv = $("#g" + i), r = drawMapOn(cv, {pais: e.pais, profile: e.p, seed: 2026, width: w, clear: true});
      $("#c" + i).innerHTML = ["f","d","i","p"].map(n => `<span>${LVLN[n].split(" ")[0]} ${pad2(r.cnt[n] || 0)}</span>`).join("");
    });
  }
  drawAll(); EJ.forEach((e, i) => hoverMap($("#g" + i)));

  /* comparador: la misma persona en dos territorios */
  const paises = d.paises.map(p => [p[0], p[1]]);
  $("#cmpctl").innerHTML = ddHTML("cA", "Territorio A", paises).replace(' class="empty"', "") + ddHTML("cB", "Territorio B", paises).replace(' class="empty"', "")
    + VidasMapa.COND.slice(0, 3).map((c, i) => ddHTML("cc" + i, c.label, c.opts.map(o => [o, o]), c.ref)).join("");
  $("#cA").value = "ES"; $("#cB").value = "AF"; $("#cc0").value = "Mujer";
  wireEmpty();
  function cmp(){
    const prof = P({}); VidasMapa.COND.slice(0, 3).forEach((c, i) => { const v = $("#cc" + i).value; if (v) prof[c.k] = v; });
    const w = Math.min(560, Math.max(240, Math.floor(($("#cmp").clientWidth - 48 - 64) / (innerWidth > 900 ? 2 : 1))));
    $("#cmp").innerHTML = ["cA", "cB"].map((id, k) => `<article><div class="hd">${d.paises.find(p => p[0] === $("#" + id).value)[1].toUpperCase()}</div><div class="gm"><canvas class="map" id="m${k}"></canvas></div><div class="ct gal" style="padding:8px 0 0" id="n${k}"></div></article>`).join("");
    ["cA", "cB"].forEach((id, k) => {
      const cv = $("#m" + k), r = drawMapOn(cv, {pais: $("#" + id).value, profile: prof, seed: 2026, width: w, clear: true});
      $("#n" + k).innerHTML = `<div class="ct">` + ["f","d","i","p"].map(n => `<span>${LVLN[n].split(" ")[0]} ${pad2(r.cnt[n] || 0)}</span>`).join("") + `</div>`;
      hoverMap(cv);
    });
  }
  $$("#cmpctl select").forEach(s => s.addEventListener("change", cmp)); cmp();

  /* en tiempo real (frame OtrasVidas_TiempoReal): desplegables a la izquierda, mapa que se genera a la derecha, descarga */
  (() => {
    $("#tcol").innerHTML = LIVE_ORDER.map(k => fieldHTML(k, d)).join("") + `<div class="recuento" id="trec"></div>`;
    $$("#tcol .dd select").forEach(s => { const f = () => s.classList.toggle("empty", !s.value); s.addEventListener("change", f); f(); });
    const cv = $("#tmap"), media = $("#tlive .panel .media"), seedIn = $("#tseed");
    let seed = newSeed(); seedIn.value = seed;
    seedIn.addEventListener("change", e => { seed = Math.min(999999, Math.max(1, parseInt(e.target.value, 10) || 1)); seedIn.value = seed; update(); });
    $("#trand").addEventListener("click", () => { seed = newSeed(); seedIn.value = seed; update(); });
    function update(){
      const r = readForm();
      $("#tprog").innerHTML = progressHTML(r.done, 10, true);
      $("#tcnt").textContent = r.done + " / 10";
      if (!r.pais){
        cv.width = 1; cv.height = 1; cv.style.width = "1px"; cv.style.height = "1px"; cv._st = null;
        $("#trec").innerHTML = recuentoHTML({}); media.classList.add("vacio"); return;
      }
      media.classList.remove("vacio");
      const w = Math.min(860, Math.max(260, media.clientWidth - 48), Math.max(560, innerHeight - 240));
      const res = drawMapOn(cv, {pais: r.pais, profile: r.profile, seed, width: w, clear: true});
      $("#trec").innerHTML = recuentoHTML(res.cnt);
    }
    $$("#tcol .dd select").forEach(s => s.addEventListener("change", update));
    hoverMap(cv); update();
    $("#tdown").addEventListener("click", () => { if (cv._st) downloadCanvas(cv, "vidas-" + selFor("PAIS").value + "-" + seed); });
    addEventListener("resize", () => { clearTimeout(window.__tto); window.__tto = setTimeout(update, 150); });
  })();

  /* leyenda: tres bases + cuatro barreras */
  const T = VidasMapa.TEXS;
  $("#legend").innerHTML = ["f","d","i"].map(n => `<div class="sw"><canvas data-sw="${n}" width="60" height="60"></canvas><div><b>${LVLN[n]}</b><span>${VidasMapa.NIV[n].d}</span></div></div>`).join("")
    + Object.keys(T).map(k => `<div class="sw"><canvas data-bar="${k}" width="84" height="84"></canvas><div><b>Barrera ${T[k].nombre.toLowerCase()}</b><span>${T[k].desc}</span></div></div>`).join("");
  $$("#legend canvas[data-sw]").forEach(c => VidasMapa.swatchBase(c, c.dataset.sw));
  $$("#legend canvas[data-bar]").forEach(c => VidasMapa.swatchBarrier(c, c.dataset.bar));
  let to; addEventListener("resize", () => { clearTimeout(to); to = setTimeout(() => { drawAll(); cmp(); }, 150); });
})();
