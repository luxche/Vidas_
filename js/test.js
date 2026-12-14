/* Test (MacBook Pro 14" - 5): formulario por secciones → «Generar mi mapa» lleva al resultado */
(async () => {
  const d = await loadData();
  const f = $("#form");
  f.innerHTML = FORM_GROUPS.map(([t, keys]) => `<section class="fsec"><h2>${t}</h2><div class="fgrid">${keys.map(k => fieldHTML(k, d)).join("")}</div></section>`).join("")
    + `<div class="actions"><a class="btn ghost" id="back" href="index.html?skip=1">← Atrás_</a><button class="btn solid" id="go" type="submit">Generar mi mapa →</button><span class="warn" id="warn"></span></div>`;
  wireEmpty();
  /* si vuelve de un resultado, recupera lo que había elegido */
  const prev = loadProfile();
  if (prev){
    selFor("PAIS").value = prev.pais || "";
    VidasMapa.COND.forEach(c => { if (prev.touched && prev.touched[c.k]) selFor(c.k).value = prev.touched[c.k]; });
    $$(".dd select").forEach(s => s.dispatchEvent(new Event("change")));
  }
  /* Atrás: a la página anterior (sin repetir la animación de inicio) */
  $("#back").addEventListener("click", e => {
    if (document.referrer && new URL(document.referrer).origin === location.origin && !/\/index\.html|\/$/.test(new URL(document.referrer).pathname) && history.length > 1){ e.preventDefault(); history.back(); }
  });
  f.addEventListener("submit", e => {
    e.preventDefault();
    const r = readForm();
    if (!r.pais){ $("#warn").textContent = "Elige primero el país: es la base de todo."; selFor("PAIS").focus(); return; }
    saveProfile({pais: r.pais, touched: r.touched, done: r.done, seed: newSeed()});
    location.href = "resultado.html";
  });
})();
