/* Resultado (MacBook Pro 14" - 6): mapa grande sin fondo ni caja + recuento + hover con la información de cada región */
(async () => {
  const d = await loadData(), s = loadProfile();
  if (!s || !s.pais){ location.replace("test.html"); return; }
  const profile = Object.assign(refProfile(), s.touched || {});
  const cv = $("#map");
  if (!s.seed) s.seed = newSeed();
  const seedIn = $("#seed");
  function setSeed(v){ s.seed = Math.min(999999, Math.max(1, parseInt(v, 10) || 1)); seedIn.value = s.seed; saveProfile(s); draw(); }
  seedIn.addEventListener("change", e => setSeed(e.target.value));
  $("#rand").addEventListener("click", () => setSeed(newSeed()));
  seedIn.value = s.seed;
  function draw(){
    const w = Math.min(980, Math.max(280, $(".mapwrap").clientWidth - 8), Math.max(640, innerHeight - 110));
    const r = drawMapOn(cv, {pais: s.pais, profile, seed: s.seed, width: w, clear: true});
    $("#rec").innerHTML = recuentoHTML(r.cnt);
  }
  draw(); hoverMap(cv);
  $("#down").addEventListener("click", () => downloadCanvas(cv, "vidas-" + s.pais + "-" + s.seed));
  let to; addEventListener("resize", () => { clearTimeout(to); to = setTimeout(draw, 150); });
})();
