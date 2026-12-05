// Sezione "Ristrutturazione": i progetti per la casa di Fabio, divisi in due parti.
//   · "Si può fare ora": planimetria attuale, solo arredo (cucinino, mobile sotto la finestra, altre idee).
//   · "Con i lavori": le opzioni che cambiano la planimetria (A1, A2, B), per ora nel cassetto.
//   · "Piante e foto": planimetrie, foto della casa, progetti d'arredo e render (album in data.galleria,
//     immagini nella cartella privata <uid>/casa/ del bucket product-photos; caricate da Claude con la
//     funzione rist-import oppure da Fabio con "+ Foto" nella scheda di un progetto).
//   · "La casa": stanze e misure, colori, materiali e dove stanno i file.
// I contenuti (misure, costi, link) stanno SOLO nell'archivio privato (settings 'ristrutturazione',
// dati di partenza in supabase/15_ristrutturazione.sql): la web app per iPhone è pubblica.
(function () {
  const S = window.LeiSections, DB = window.LeiDB, K = window.LeiCore;

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  const euro = n => `€ ${Number(n).toLocaleString("it-IT", { maximumFractionDigits: 0 })}`;

  const STATI = [
    ["idea", "Idea"], ["misure", "Da misurare"], ["preventivo", "Preventivo"],
    ["in_corso", "In corso"], ["fatto", "Fatto"], ["cassetto", "Nel cassetto"]
  ];
  const statoLabel = id => (STATI.find(s => s[0] === id) || ["", id || ""])[1];
  const TABS = [["ora", "Si può fare ora"], ["lavori", "Con i lavori"], ["foto", "Piante e foto"], ["casa", "La casa"]];
  const GRUPPI = [["piante", null], ["casa", "La casa com'era e com'è"], ["arredo", "Progetti d'arredo"], ["lavori", "Render con i lavori"], ["idee", "Ispirazioni"]];

  // ---------- Dati ----------
  const PATH = "settings?key=eq.ristrutturazione&select=value";
  let root = null, ui = {}, data = null, tab = "ora", missing = false;

  async function load(cacheOnly) {
    const rows = await (cacheOnly ? DB.peek(PATH) : DB.load(PATH));
    if (!rows || !rows.length) return null;
    try { return JSON.parse(rows[0].value); } catch (e) { return null; }
  }
  async function refresh() {
    try {
      const d = await load(false);
      missing = !d;
      if (d) data = d;
      render();
    } catch (e) {
      if (e.status === 401) return;
      if (!data) { ui.body.innerHTML = ""; ui.body.appendChild(h("div", "sec-empty", "Non riesco a scaricare i progetti. Controlla il Wi-Fi e riapri la sezione.")); }
    }
  }
  let saveTimer = null;
  function save() {
    data.updatedAt = S.D.iso(new Date());
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => DB.save("settings", { key: "ristrutturazione", value: JSON.stringify(data) }, "user_id,key"), 600);
  }

  // ---------- Interfaccia ----------
  function build(el) {
    el.innerHTML = "";
    el.classList.add("sec-rist");
    const head = S.header("Ristrutturazione");
    ui.sub = head.querySelector(".sec-sub");
    ui.sync = head.querySelector(".sec-sync");
    ui.tabs = h("div", "sec-tabs");
    TABS.forEach(([id, label]) => {
      const b = h("button", "pill small", label);
      b.dataset.tab = id;
      b.addEventListener("click", () => { tab = id; render(); });
      ui.tabs.appendChild(b);
    });
    head.insertBefore(ui.tabs, ui.sync);
    ui.body = h("div", "rs-body");
    ui.sheet = h("div", "sheet rs-sheet");
    ui.sheet.hidden = true;
    ui.sheet.addEventListener("click", e => { if (e.target === ui.sheet) closeSheet(); });
    ui.viewer = h("div", "rs-viewer");
    ui.viewer.hidden = true;
    el.append(head, ui.body, ui.sheet, ui.viewer);
  }

  function render() {
    if (!root) return;
    ui.tabs.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
    S.syncLabel(ui.sync);
    ui.body.innerHTML = "";
    if (!data) {
      ui.body.appendChild(h("div", "sec-empty", missing
        ? "I progetti non sono ancora nell'archivio: va eseguito una volta supabase/15_ristrutturazione.sql."
        : "Carico i progetti…"));
      return;
    }
    ui.sub.textContent = data.casa && data.casa.titolo ? data.casa.titolo : "";
    if (tab === "casa") return renderCasa();
    if (tab === "foto") return renderFoto();
    const parte = tab === "ora" ? "arredo" : "lavori";
    const list = (data.progetti || []).filter(p => p.parte === parte);
    if (tab === "ora") {
      groupInto(ui.body, "Progetti principali", list.filter(p => p.principale));
      groupInto(ui.body, "Altre idee e cose da fare", list.filter(p => !p.principale));
    } else {
      if (data.lavoriNota) ui.body.appendChild(h("p", "rs-intro", data.lavoriNota));
      groupInto(ui.body, "Opzioni che cambiano la planimetria", list);
    }
    const add = h("button", "pill small rs-add", "+ Nuova idea");
    add.addEventListener("click", () => openNew(parte));
    ui.body.appendChild(add);
  }

  function groupInto(host, title, list) {
    if (!list.length) return;
    host.appendChild(h("div", "zone-h rs-group", title));
    const grid = h("div", "rs-grid");
    list.forEach(p => grid.appendChild(card(p)));
    host.appendChild(grid);
  }

  function card(p) {
    const c = h("button", "card rs-card" + (p.principale ? " main" : "") + (p.stato === "fatto" ? " done" : ""));
    const top = h("div", "rs-top");
    const titles = h("div", "rs-titles");
    titles.append(h("div", "rs-room", p.stanza || ""), h("div", "rs-title", p.titolo));
    top.append(titles, h("span", "rs-stato st-" + (p.stato || "idea"), statoLabel(p.stato)));
    c.appendChild(top);
    if (p.sintesi) c.appendChild(h("p", "rs-sum", p.sintesi));
    const foot = h("div", "rs-foot");
    if (p.costo && (p.costo.importo || p.costo.nota)) foot.appendChild(h("span", "rs-cost", p.costo.importo ? euro(p.costo.importo) + (p.costo.nota ? " · " + p.costo.nota : "") : p.costo.nota));
    const todo = p.todo || [];
    if (todo.length) {
      const n = todo.filter(t => t.done).length;
      foot.appendChild(h("span", "rs-todo", `${n} di ${todo.length} fatte`));
    }
    if (foot.children.length) c.appendChild(foot);
    c.addEventListener("click", () => openDetail(p));
    return c;
  }

  function renderCasa() {
    const C = data.casa || {};
    const wrap = h("div", "rs-casa");
    const left = h("div", "card rs-panel");
    if (C.sintesi) left.appendChild(h("p", "rs-intro", C.sintesi));
    left.appendChild(h("div", "zone-h", "Stanza per stanza"));
    (C.stanze || []).forEach(s => {
      const r = h("div", "rs-room-row");
      r.append(h("div", "rs-rn", s.nome), h("div", "rs-rm", s.misure || ""), h("div", "rs-rt", s.note || ""));
      left.appendChild(r);
    });
    const right = h("div", "rs-side");
    if ((C.palette || []).length) {
      const pal = h("div", "card rs-panel");
      pal.appendChild(h("div", "zone-h", "Colori"));
      C.palette.forEach(p => {
        const r = h("div", "rs-pal");
        const sw = h("div", "rs-sw");
        (p.colori || []).forEach(col => { const i = h("i"); i.style.background = col; sw.appendChild(i); });
        const t = h("div");
        t.append(h("div", "rs-pn", p.nome), h("div", "rs-pt", p.note || ""));
        r.append(sw, t);
        pal.appendChild(r);
      });
      right.appendChild(pal);
    }
    if ((C.risorse || []).length) {
      const res = h("div", "card rs-panel");
      res.appendChild(h("div", "zone-h", "Materiale e file"));
      C.risorse.forEach(x => {
        const r = h(x.url ? "button" : "div", "rs-res" + (x.url ? " link" : ""));
        r.append(h("div", "rs-pn", x.titolo + (x.url ? " ↗" : "")), h("div", "rs-pt", x.note || ""));
        if (x.url) r.addEventListener("click", () => K.L.openUrl(x.url, "com.android.chrome"));
        res.appendChild(r);
      });
      right.appendChild(res);
    }
    wrap.append(left, right);
    ui.body.appendChild(wrap);
  }

  // ---------- Pannelli ----------
  function closeSheet() { if (!ui.sheet) return; ui.sheet.hidden = true; ui.sheet.innerHTML = ""; }
  function sheet(title) {
    ui.sheet.innerHTML = "";
    const box = h("div", "sheet-box rs-box");
    const x = h("button", "rs-x", "✕");
    x.setAttribute("aria-label", "Chiudi");
    x.addEventListener("click", () => { closeSheet(); render(); });
    box.append(x, h("h3", null, title));
    ui.sheet.appendChild(box);
    ui.sheet.hidden = false;
    return box;
  }

  function openDetail(p) {
    const box = sheet(p.titolo);
    if (p.stanza) box.appendChild(h("div", "rs-room", p.stanza));
    if (p.sintesi) box.appendChild(h("p", "rs-sum", p.sintesi));
    fotoProgetto(box, p);

    const st = h("div", "rs-states");
    STATI.forEach(([id, label]) => {
      const b = h("button", "pill small" + (p.stato === id ? " on" : ""), label);
      b.addEventListener("click", () => { p.stato = id; save(); st.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); });
      st.appendChild(b);
    });
    box.appendChild(st);

    if ((p.dettagli || []).length) {
      box.appendChild(h("div", "zone-h", "Dettagli"));
      const ul = h("ul", "rs-list");
      p.dettagli.forEach(d => ul.appendChild(h("li", null, d)));
      box.appendChild(ul);
    }
    if (p.costo && (p.costo.importo || p.costo.nota)) {
      box.appendChild(h("div", "zone-h", "Costo"));
      box.appendChild(h("p", "rs-cost", (p.costo.importo ? euro(p.costo.importo) + " " : "") + (p.costo.nota || "")));
    }

    box.appendChild(h("div", "zone-h", "Da fare"));
    const todo = h("div", "rs-checks");
    const drawTodo = () => {
      todo.innerHTML = "";
      (p.todo || []).forEach(t => {
        const r = h("button", "rs-check" + (t.done ? " on" : ""));
        r.append(h("span", "rs-box-i", t.done ? "✓" : ""), h("span", null, t.t));
        r.addEventListener("click", () => { t.done = !t.done; save(); drawTodo(); });
        todo.appendChild(r);
      });
      const add = h("input", "field rs-addtodo");
      add.placeholder = "+ aggiungi una cosa da fare";
      add.addEventListener("keydown", e => {
        if (e.key !== "Enter" || !add.value.trim()) return;
        (p.todo = p.todo || []).push({ t: add.value.trim(), done: false });
        save(); drawTodo();
      });
      todo.appendChild(add);
    };
    drawTodo();
    box.appendChild(todo);

    const note = h("textarea", "field rs-note");
    note.placeholder = "Note (misure prese, negozi, idee…)";
    note.value = p.nota || "";
    note.addEventListener("input", () => { p.nota = note.value; save(); });
    box.appendChild(note);

    const row = h("div", "row");
    (p.link || []).forEach(l => {
      const b = h("button", "primary", l.label + " ↗");
      b.addEventListener("click", () => K.L.openUrl(l.url, "com.android.chrome"));
      row.appendChild(b);
    });
    const ask = h("button", null, "Chiedi a Claude");
    ask.addEventListener("click", () => askClaude(p));
    row.appendChild(ask);
    box.appendChild(row);
  }

  // Copia il progetto e apre Claude: Fabio incolla e chiede un parere
  function askClaude(p) {
    const lines = [`Progetto per casa mia: ${p.titolo}${p.stanza ? " (" + p.stanza + ")" : ""}.`, p.sintesi || ""];
    (p.dettagli || []).forEach(d => lines.push("- " + d));
    if (p.nota) lines.push("Note: " + p.nota);
    lines.push("", "Cosa ne pensi? Cosa mi manca da decidere o da misurare?");
    const text = lines.filter(x => x !== null).join("\n");
    const done = () => { K.toast("Progetto copiato: incollalo in Claude"); K.L.openUrl("https://claude.ai/new", "com.anthropic.claude"); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done);
    else done();
  }

  function openNew(parte) {
    const box = sheet("Nuova idea");
    const t = h("input", "field"); t.placeholder = "Titolo (es. Tende della camera)";
    const r = h("input", "field"); r.placeholder = "Stanza";
    const s = h("textarea", "field"); s.placeholder = "Due righe per descriverla";
    box.append(t, r, s);
    const row = h("div", "row");
    const ok = h("button", "primary", "Aggiungi");
    ok.addEventListener("click", () => {
      if (!t.value.trim()) return K.toast("Scrivi almeno il titolo");
      data.progetti = data.progetti || [];
      data.progetti.push({ id: "p" + Date.now(), parte, titolo: t.value.trim(), stanza: r.value.trim(), sintesi: s.value.trim(), stato: parte === "lavori" ? "cassetto" : "idea", todo: [] });
      save(); closeSheet(); render();
    });
    const no = h("button", null, "Annulla");
    no.addEventListener("click", closeSheet);
    row.append(no, ok);
    box.appendChild(row);
    t.focus();
  }

  // ---------- Piante e foto ----------
  // Album in data.galleria: { id, titolo, nota, parte: piante|casa|arredo|lavori|idee, progetti: [id], foto: [{ p, t, d }] }
  // p/t = immagine (1600 px) e miniatura (420 px), percorsi dentro la cartella privata dell'utente.
  const signed = {};   // percorso completo → { url, until }
  async function urls(paths) {
    const uid = DB.uid();
    if (!uid) return {};
    const now = Date.now(), out = {}, need = [];
    paths.forEach(p => {
      const full = `${uid}/${p}`, c = signed[full];
      if (c && c.until > now) out[p] = c.url; else need.push(full);
    });
    for (let i = 0; i < need.length; i += 100) {
      const got = await DB.signPhotos(need.slice(i, i + 100)).catch(() => ({}));
      Object.keys(got).forEach(full => {
        signed[full] = { url: got[full], until: now + 50 * 60 * 1000 };
        out[full.slice(uid.length + 1)] = got[full];
      });
    }
    return out;
  }
  const albums = () => data.galleria || [];

  // Riempie le <img data-src> di un contenitore con gli indirizzi firmati (le miniature si caricano quando servono)
  async function fillThumbs(host) {
    const imgs = [...host.querySelectorAll("img[data-src]")];
    if (!imgs.length) return;
    const map = await urls([...new Set(imgs.map(i => i.dataset.src))]);
    imgs.forEach(i => {
      const u = map[i.dataset.src];
      if (u) i.src = u; else i.closest(".rs-th")?.classList.add("off");
    });
  }

  function thumb(album, idx) {
    const f = album.foto[idx];
    const b = h("button", "rs-th");
    const img = h("img");
    img.loading = "lazy";
    img.alt = f.d || album.titolo;
    img.dataset.src = f.t || f.p;
    b.appendChild(img);
    b.addEventListener("click", () => openViewer(album, idx));
    return b;
  }

  function albumBlock(a, big) {
    const box = h("div", "card rs-album" + (big ? " big" : ""));
    const head = h("div", "rs-album-h");
    head.append(h("div", "rs-pn", a.titolo), h("span", "rs-pt", `${a.foto.length} ${a.foto.length === 1 ? "immagine" : "immagini"}`));
    box.appendChild(head);
    if (a.nota) box.appendChild(h("div", "rs-pt", a.nota));
    const strip = h("div", "rs-strip");
    a.foto.forEach((f, i) => strip.appendChild(thumb(a, i)));
    box.appendChild(strip);
    return box;
  }

  function renderFoto() {
    const list = albums().filter(a => (a.foto || []).length);
    if (!list.length) {
      ui.body.appendChild(h("div", "sec-empty", "Piante e foto non sono ancora nell'archivio."));
      return;
    }
    if (!DB.uid()) ui.body.appendChild(h("p", "rs-intro", "Le immagini si vedono dopo l'accesso all'archivio."));
    GRUPPI.forEach(([parte, title]) => {
      const group = list.filter(a => (a.parte || "idee") === parte);
      if (!group.length) return;
      if (title) ui.body.appendChild(h("div", "zone-h rs-group", title));
      group.forEach(a => ui.body.appendChild(albumBlock(a, parte === "piante")));
    });
    const other = list.filter(a => !GRUPPI.some(g => g[0] === (a.parte || "idee")));
    other.forEach(a => ui.body.appendChild(albumBlock(a)));
    fillThumbs(ui.body);
  }

  // Foto legate a un progetto (render delle opzioni, foto prima/dopo) + pulsante per aggiungerne
  function fotoProgetto(box, p) {
    const list = albums().filter(a => (a.progetti || []).includes(p.id) && (a.foto || []).length);
    const wrap = h("div", "rs-pfoto");
    list.forEach(a => {
      const strip = h("div", "rs-strip");
      a.foto.forEach((f, i) => strip.appendChild(thumb(a, i)));
      if (list.length > 1) wrap.appendChild(h("div", "rs-pt", a.titolo));
      wrap.appendChild(strip);
    });
    const add = h("button", "pill small rs-addfoto", "+ Foto");
    add.addEventListener("click", () => addPhotos(p, add));
    wrap.appendChild(add);
    box.appendChild(wrap);
    fillThumbs(wrap);
  }

  // Riduce una foto del dispositivo (lato lungo max) e la restituisce come JPEG
  function shrink(file, max, q) {
    return new Promise((ok, ko) => {
      const img = new Image(), u = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u);
        c.toBlob(b => b ? ok(b) : ko(new Error("foto non leggibile")), "image/jpeg", q);
      };
      img.onerror = () => { URL.revokeObjectURL(u); ko(new Error("foto non leggibile")); };
      img.src = u;
    });
  }

  function addPhotos(p, btn) {
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = "image/*"; inp.multiple = true;
    inp.addEventListener("change", async () => {
      const files = [...inp.files];
      if (!files.length) return;
      const id = "p-" + String(p.id).toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 30);
      let a = albums().find(x => x.id === id);
      if (!a) {
        a = { id, titolo: "Foto: " + p.titolo, parte: p.parte === "lavori" ? "lavori" : "arredo", progetti: [p.id], foto: [] };
        (data.galleria = data.galleria || []).push(a);
      }
      btn.disabled = true;
      let n = 0;
      for (const f of files) {
        btn.textContent = `Carico ${++n} di ${files.length}…`;
        try {
          const name = `casa/${id}/${Date.now().toString(36)}`;
          await DB.uploadPhoto(`${name}.jpg`, await shrink(f, 1600, .82));
          await DB.uploadPhoto(`${name}_t.jpg`, await shrink(f, 420, .7));
          a.foto.push({ p: `${name}.jpg`, t: `${name}_t.jpg`, d: new Date().toLocaleDateString("it-IT") });
          save();
        } catch (e) { K.toast("Foto non caricata: " + e.message); }
      }
      openDetail(p);
    });
    inp.click();
  }

  // Visore a tutto schermo: ‹ › o scorrimento per cambiare, doppio tocco per ingrandire (utile per le piante)
  let view = null;
  function openViewer(album, idx) {
    view = { album, idx };
    ui.viewer.innerHTML = "";
    const stage = h("div", "rs-stage");
    const img = h("img");
    stage.appendChild(img);
    const cap = h("div", "rs-cap");
    const x = h("button", "rs-x", "✕");
    x.addEventListener("click", closeViewer);
    const prev = h("button", "rs-nav prev", "‹"), next = h("button", "rs-nav next", "›");
    prev.addEventListener("click", () => step(-1));
    next.addEventListener("click", () => step(1));
    ui.viewer.append(stage, cap, prev, next, x);
    let sx = null, last = 0;
    stage.addEventListener("touchstart", e => { sx = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    stage.addEventListener("touchend", e => {
      if (sx === null || stage.classList.contains("zoom")) return;
      const dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 60) step(dx < 0 ? 1 : -1);
    });
    stage.addEventListener("click", () => {
      const t = Date.now();
      if (t - last < 320) stage.classList.toggle("zoom");
      last = t;
    });
    ui.viewer.hidden = false;
    show();
  }
  async function show() {
    if (!view) return;
    const { album, idx } = view, f = album.foto[idx];
    const stage = ui.viewer.querySelector(".rs-stage"), img = stage.querySelector("img");
    stage.classList.remove("zoom");
    stage.scrollTo(0, 0);
    img.removeAttribute("src");
    ui.viewer.querySelector(".rs-cap").textContent = [album.titolo, `${idx + 1} di ${album.foto.length}`, f.d].filter(Boolean).join(" · ");
    ui.viewer.querySelector(".prev").hidden = idx === 0;
    ui.viewer.querySelector(".next").hidden = idx === album.foto.length - 1;
    const map = await urls([f.p]);
    if (view && view.album === album && view.idx === idx) {
      if (map[f.p]) img.src = map[f.p];
      else ui.viewer.querySelector(".rs-cap").textContent = "Immagine non disponibile (serve la connessione)";
    }
  }
  function step(d) {
    if (!view) return;
    const i = view.idx + d;
    if (i < 0 || i >= view.album.foto.length) return;
    view.idx = i;
    show();
  }
  function closeViewer() {
    view = null;
    if (!ui.viewer) return;
    ui.viewer.hidden = true;
    ui.viewer.innerHTML = "";   // libera l'immagine grande
  }

  S.register("ristrutturazione", {
    open(el, opts) {
      root = el;
      tab = opts && opts.tab ? opts.tab : "ora";
      build(el);
      render();
      if (!data) load(true).then(d => { if (d && !data) { data = d; render(); } }).catch(() => { });
      refresh();
    },
    close() { root = null; closeViewer(); closeSheet(); DB.flush(); },
    back() {
      if (ui.viewer && !ui.viewer.hidden) { closeViewer(); return true; }
      if (ui.sheet && !ui.sheet.hidden) { closeSheet(); render(); return true; }
      return false;
    },
    sync() { if (root && ui.sync) S.syncLabel(ui.sync); }
  });
})();
