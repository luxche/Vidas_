/* Test en vivo (MacBook Pro 14" - 4): a la izquierda los 10 desplegables, a la derecha el mapa que se genera */
(async () => {
  const d = await loadData();
  $("#col").innerHTML = LIVE_ORDER.map(k => fieldHTML(k, d)).join("") + `<div class="recuento" id="rec"></div>`;
  wireEmpty();
  const cv = $("#map"), media = $(".panel .media");
  let seed = newSeed(); const seedIn = $("#seed"); seedIn.value = seed;
  seedIn.addEventListener("change", e => { seed = Math.min(999999, Math.max(1, parseInt(e.target.value, 10) || 1)); seedIn.value = seed; update(); });
  $("#rand").addEventListener("click", () => { seed = newSeed(); seedIn.value = seed; update(); });
  function update(){
    const r = readForm();
    $("#prog").innerHTML = progressHTML(r.done, 10, true);
    $("#cnt").textContent = r.done + " / 10";
    if (!r.pais){
      cv.width = 1; cv.height = 1; cv.style.width = "1px"; cv.style.height = "1px"; cv._st = null;
      $("#rec").innerHTML = recuentoHTML({}); media.classList.add("vacio"); return;
    }
    media.classList.remove("vacio");
    const w = Math.min(860, Math.max(260, media.clientWidth - 48), Math.max(560, innerHeight - 240));
    const res = drawMapOn(cv, {pais: r.pais, profile: r.profile, seed, width: w, clear: true});
    $("#rec").innerHTML = recuentoHTML(res.cnt);
  }
  $$(".dd select").forEach(s => s.addEventListener("change", update));
  hoverMap(cv); update();
  $("#down").addEventListener("click", () => { if (cv._st) downloadCanvas(cv, "vidas-" + selFor("PAIS").value + "-" + seed); });
  let to; addEventListener("resize", () => { clearTimeout(to); to = setTimeout(update, 150); });
})();
