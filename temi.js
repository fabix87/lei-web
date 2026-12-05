// Temi di colore di Lei (variabili in temi.css). Si sceglie tenendo premuto "Impostazioni" (pannello dello sfondo).
// Caricato nel <head>: applica subito il tema salvato, così la pagina non lampeggia con i colori di prima.
// I temi con "natale" aggiungono le decorazioni: neve sui riquadri e qualche simbolo (niente animazioni pesanti).
window.LEI_TEMI = [
  { id: "", nome: "Ghibli notte", c: ["#08131C", "#3FA9B8", "#F2C66D"] },
  { id: "abete", nome: "Abete", c: ["#07150F", "#D9544D", "#F2C66D"], natale: true },
  { id: "agrifoglio", nome: "Agrifoglio", c: ["#170A0C", "#4FB477", "#F2C66D"], natale: true },
  { id: "vigilia", nome: "Vigilia", c: ["#0A1712", "#E9C46A", "#E5534B"], natale: true }
];
(function () {
  var root = document.documentElement;

  window.LeiApplicaTema = function (id, salva) {
    var t = window.LEI_TEMI.filter(function (x) { return x.id === id; })[0] || window.LEI_TEMI[0];
    if (t.id) root.dataset.tema = t.id; else delete root.dataset.tema;
    if (t.natale) root.dataset.natale = "1"; else delete root.dataset.natale;
    if (salva) { try { localStorage.setItem("lei.tema", t.id); } catch (e) {} }
  };

  var salvato = "";
  try { salvato = localStorage.getItem("lei.tema") || ""; } catch (e) {}
  window.LeiApplicaTema(salvato, false);
})();
