// Lei per iPhone: guscio della web app. Prende il posto di app.js (che sul tablet disegna la Home)
// e offre alle sezioni le stesse funzioni (window.LeiCore), con il ponte Android sostituito dal browser.
(function () {
  const C = window.LEI_CONFIG;
  const $ = s => document.querySelector(s);

  // ---- Altezza dello schermo: aperta dall'icona, iOS può dare alla pagina meno dello schermo intero (fascia vuota
  // in fondo). In quel caso la pagina prende l'altezza vera dello schermo (navigator.standalone = aperta dall'icona).
  function fitScreen() {
    if (!navigator.standalone) return;
    const land = matchMedia("(orientation: landscape)").matches;
    const h = land ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height);
    document.documentElement.style.setProperty("--app-h", h + "px");
  }
  fitScreen();
  window.addEventListener("resize", fitScreen);

  // ---- Ponte: sul tablet è Java, qui fa quello che può fare Safari ----
  const L = {
    launch: () => false,
    isInstalled: () => false,
    openUrl: u => { window.location.href = u; },
    share: text => {
      if (navigator.share) navigator.share({ text }).catch(() => { });
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast("Copiato"));
    },
    vibrate: ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } },
    keepScreenOn: () => { },
    notify: msg => toast(msg)
  };

  // Icone a linea sottile, le stesse del tablet
  const ICONS = {
    leaf: '<path d="M5 19c0-8 5-14 14-14 0 9-6 14-14 14z"/><path d="M5 19l7-7"/>',
    dumbbell: '<path d="M3 10v4M6 8v8M18 8v8M21 10v4M6 12h12"/>',
    box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>',
    pen: '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 7l3 3"/>',
    basket: '<path d="M3 10h18l-2 9H5z"/><path d="M8 10l4-6 4 6M9 14v2M15 14v2"/>',
    ruler: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
    house: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/>',
    wallet: '<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1z"/><path d="M4 7l11-3v3M16 13h2"/>',
    discs: '<rect x="4" y="5" width="9" height="14" rx="1"/><circle cx="16" cy="12" r="5"/><circle cx="16" cy="12" r="1"/>',
    sync: '<path d="M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3"/><path d="M18 3v4h-4M6 21v-4h4"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.9-.6-1.3-.6-2.1 0-.9.7-1.5 1.6-1.5H17a4 4 0 0 0 4-4c0-4.8-4-8.8-9-8.8z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="14.5" cy="7" r="1"/>'
  };
  const svg = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ""}</svg>`;

  // ---- Messaggio breve in basso ----
  let toastTimer = null;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), 2600);
  }

  function closeOverlays() {
    if (window.LeiSections && window.LeiSections.isOpen()) window.LeiSections.close();
  }

  window.LeiCore = {
    L, svg, toast, closeOverlays,
    overlayOpen: () => !!(window.LeiSections && window.LeiSections.isOpen()),
    refreshHome: () => { tick(); renderSync(); renderDay(); }
  };

  // ---- Saluto, ora e data ----
  function tick() {
    const now = new Date(), h = now.getHours();
    const saluto = h < 5 ? "Buonanotte" : h < 13 ? "Buongiorno" : h < 18 ? "Buon pomeriggio" : "Buonasera";
    $("#greeting").textContent = `${saluto}, ${C.name}`;
    $("#clock").textContent = now.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
    $("#date").textContent = now.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
  }

  // ---- Giornata: pagina a sinistra della Home e promemoria sotto il saluto (dati da giornata.js) ----
  function renderDay() {
    const G = window.LeiGiornata, now = new Date();
    $("#wdWeek").textContent = now.toLocaleDateString("it-IT", { weekday: "long" });
    $("#wdDate").textContent = now.toLocaleDateString("it-IT", { day: "numeric", month: "long" });
    const chips = (el, list) => { el.innerHTML = ""; list.forEach(t => { const c = document.createElement("span"); c.className = "chip"; c.textContent = t; el.appendChild(c); }); };
    const today = G.day(0);
    chips($("#wdChips"), today.allDay);
    G.render($("#wdTimeline"), { items: today.items });
    // Domani: solo gli impegni del calendario, tutti, nel riquadro che arriva fino in fondo
    const tomorrow = G.day(1);
    chips($("#wdTomorrowChips"), tomorrow.allDay);
    G.render($("#wdTomorrow"), { items: tomorrow.items.filter(it => it.kind === "event"), offset: 1 });
    const empty = $("#wdTomorrow .tl-empty");
    if (empty) empty.textContent = tomorrow.allDay.length ? "Nessun altro impegno" : "Nessun impegno";
    $("#wdLink").hidden = G.linked !== false;

    const list = $("#wMemoList");
    list.innerHTML = "";
    const next = G.next(3);
    if (!next.length) list.innerHTML = '<li class="w-memo-empty">Niente in programma</li>';
    next.forEach(it => {
      const li = document.createElement("li");
      li.className = `w-memo-item ${it.kind}${it.live ? " live" : ""}`;
      li.innerHTML = `<span class="w-memo-t"></span><span class="w-memo-i">${G.svg(it.icon)}</span><span class="w-memo-l"></span>`;
      li.querySelector(".w-memo-t").textContent = it.when;
      li.querySelector(".w-memo-l").textContent = it.label;
      list.appendChild(li);
    });
  }

  function setupPager() {
    const pager = $("#wPager"), dots = $("#wDots").children;
    let onDay = false;   // pagina mostrata: resta quella anche quando lo schermo cambia misura (tastiera, rotazione)
    const place = () => { pager.scrollLeft = onDay ? 0 : pager.clientWidth; };
    place();
    requestAnimationFrame(place);
    window.addEventListener("resize", place);
    pager.addEventListener("scroll", () => {
      onDay = pager.scrollLeft < pager.clientWidth / 2;
      dots[0].classList.toggle("on", onDay);
      dots[1].classList.toggle("on", !onDay);
    }, { passive: true });
    $("#wMemo").addEventListener("click", () => pager.scrollTo({ left: 0, behavior: "smooth" }));
    $("#wdIcsSave").addEventListener("click", async () => {
      if (!window.LeiDB.signedIn) return toast("Accedi prima: apri una sezione e inserisci email e password");
      const res = await window.LeiGiornata.link($("#wdIcs").value);
      if (res === "formato") return toast("Non sembra un indirizzo iCal di Google Calendar (finisce con .ics)");
      if (res === "pubblico") return toast("Questo è l'indirizzo pubblico: serve l'indirizzo SEGRETO, quello che contiene \"private-\"");
      $("#wdIcs").value = "";
      toast(window.LeiGiornata.linked ? "Calendario collegato" : "Salvato: il calendario arriverà alla prossima sincronizzazione");
      renderDay();
    });
    // Pulsante ⟳ della Giornata: rilegge subito il calendario
    const rb = $("#wdRefresh");
    rb.innerHTML = svg("sync");
    rb.addEventListener("click", async () => {
      rb.classList.add("spin");
      const res = await window.LeiGiornata.refresh(true);
      rb.classList.remove("spin");
      renderDay();
      toast({ ok: "Calendario aggiornato", nolink: "Collega prima Google Calendar (qui sotto)", errore: "Calendario non raggiungibile: resta l'ultima copia", accesso: "Accedi prima: apri una sezione e inserisci email e password" }[res] || "Aggiornato");
    });
    window.addEventListener("lei-giornata", renderDay);
    renderDay();
  }

  // ---- Pulsanti delle sezioni ----
  function setupCards() {
    document.querySelectorAll("[data-sec]").forEach(b => {
      b.querySelector(".w-icon").innerHTML = svg(b.dataset.icon);
      b.addEventListener("click", () => {
        const opts = b.dataset.tab ? { tab: b.dataset.tab } : undefined;
        window.LeiSections.open(b.dataset.sec, opts);
      });
    });
  }

  // ---- SYNC ----
  function renderSync() {
    $("#syncState").textContent = window.LeiSync.status();
    $("#syncBtn").classList.toggle("pending", window.LeiDB.pending > 0);
  }
  function setupSync() {
    const btn = $("#syncBtn");
    btn.querySelector(".w-sync-icon").innerHTML = svg("sync");
    btn.addEventListener("click", async () => {
      btn.classList.add("spin");
      const msg = await window.LeiSync.run();
      btn.classList.remove("spin");
      toast(msg);
      renderSync();
    });
    window.LeiDB.onChange(renderSync);
    window.addEventListener("lei-synced", () => window.LeiDispensa && window.LeiDispensa.renderTiles(true));
    renderSync();
  }

  // ---- Colori di Lei: come il pannello del tablet (temi.js applica e salva la scelta in localStorage) ----
  function setupTema() {
    const sheet = $("#temaSheet"), host = $("#temaPick");
    if (!sheet || !window.LEI_TEMI) return;
    $("#temaBtn").innerHTML = svg("palette");
    const meta = document.querySelector('meta[name="theme-color"]');
    const draw = () => {
      const cur = document.documentElement.dataset.tema || "";
      host.innerHTML = "";
      window.LEI_TEMI.forEach(t => {
        const b = document.createElement("button");
        b.dataset.tema = t.id;
        b.className = t.id === cur ? "on" : "";
        const sw = document.createElement("i");
        sw.style.background = `linear-gradient(90deg, ${t.c[0]} 0 50%, ${t.c[1]} 50% 75%, ${t.c[2]} 75%)`;
        const n = document.createElement("span");
        n.textContent = t.nome;
        b.append(sw, n);
        b.addEventListener("click", () => {
          window.LeiApplicaTema(t.id, true);
          if (meta) meta.content = t.c[0];
          draw();
        });
        host.appendChild(b);
      });
    };
    const t0 = window.LEI_TEMI.find(t => t.id === (document.documentElement.dataset.tema || ""));
    if (meta && t0) meta.content = t0.c[0];
    $("#temaBtn").addEventListener("click", () => { draw(); sheet.hidden = false; });
    $("#temaClose").addEventListener("click", () => { sheet.hidden = true; });
    sheet.addEventListener("click", e => { if (e.target === sheet) sheet.hidden = true; });
  }

  // ---- Chiudere una sezione con lo scorrimento dal bordo sinistro (su iPhone non c'è il tasto Back) ----
  function setupEdgeSwipe() {
    let x0 = null, y0 = 0;
    document.addEventListener("touchstart", e => {
      const t = e.touches[0];
      x0 = window.LeiSections.isOpen() && t.clientX < 24 ? t.clientX : null;
      y0 = t.clientY;
    }, { passive: true });
    document.addEventListener("touchend", e => {
      if (x0 === null) return;
      const t = e.changedTouches[0];
      if (t.clientX - x0 > 80 && Math.abs(t.clientY - y0) < 60) {
        if (!window.LeiSections.back()) window.LeiSections.close();
      }
      x0 = null;
    }, { passive: true });
  }

  window.addEventListener("DOMContentLoaded", () => {
    tick();
    setInterval(() => { const m = new Date().getMinutes(); tick(); if (m !== lastMinute) { lastMinute = m; renderDay(); } }, 10000);
    setupCards();
    setupSync();
    setupTema();
    setupEdgeSwipe();
    setupPager();
  });
  let lastMinute = new Date().getMinutes();

  // Copia per l'uso senza rete e aggiornamenti automatici
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => { });
  }
})();
