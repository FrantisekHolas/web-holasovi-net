/*
  Zlaté prasátko: na Štědrý den od 16:00 (český čas, za tmy) se v zasněžené krajině vánoční malby
  objeví zlaté prasátko. Kdo na Štědrý den moc nejí a nechá si chuť na večeři, ten ho podle tradice uvidí.
  Klepnutí na prasátko otevře kartičku s přáním.
  Poloha v malbě: [vlevo, nahoře, šířka, výška] v procentech malby pro čtverec, výšku a panorama.
  Vyzkoušení: holasovi.net/?datum=2026-12-24T16:00
*/
(function () {
  'use strict';

  var H = window.HOLASOVI || {};
  var motiv = H.motiv;
  var platno = document.getElementById('platno');
  var POLOHA = { 'vanoce': { ctverec: [61.5, 72.5, 7, 9.8], vyska: [61, 69, 11.5, 9], panorama: [72.5, 67, 3.6, 18.1] } };
  var OD_HODINY = 16;
  if (!platno || !motiv || !POLOHA[motiv.id] || !H.kalendar || !H.ted || typeof HTMLDialogElement !== 'function') return;

  function jeCas() {
    var c = H.kalendar.casVPraze(H.ted());
    return c.mesic === 12 && c.den === 24 && c.hodina >= OD_HODINY;
  }
  var dnes = H.kalendar.casVPraze(H.ted());
  if (dnes.mesic !== 12 || dnes.den !== 24) return;

  // obrázek: assets/img/prasatko.webp (300 × 420, průhledné pozadí), jiskřičky přes něj
  var JISKRY =
    '<svg class="prasatko__jiskry" viewBox="0 0 100 140" aria-hidden="true">' +
      '<path class="prasatko__jiskra" d="M10 30l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>' +
      '<path class="prasatko__jiskra" d="M88 14l1.6 4.4 4.4 1.6-4.4 1.6L88 26l-1.6-4.4L82 20l4.4-1.6z"/>' +
      '<path class="prasatko__jiskra" d="M92 96l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4z"/>' +
    '</svg>';
  var OBRAZEK = '<img src="assets/img/prasatko.webp" alt="" width="300" height="420" decoding="async">' + JISKRY;

  var tlacitko = null;
  function ukaz() {
    if (tlacitko || !jeCas()) return;
    var poloha = POLOHA[motiv.id];
    tlacitko = document.createElement('button');
    tlacitko.type = 'button';
    tlacitko.className = 'prasatko';
    tlacitko.setAttribute('aria-haspopup', 'dialog');
    tlacitko.setAttribute('aria-label', 'Zlaté prasátko');
    tlacitko.title = 'Zlaté prasátko';
    tlacitko.innerHTML = OBRAZEK;
    [['ctverec', 'c'], ['vyska', 'v'], ['panorama', 'p']].forEach(function (f) {
      var a = poloha[f[0]];
      // jen v malbě tohoto motivu (náhradní malba ročního období má jinou krajinu)
      if (!a || (motiv.zdroje && motiv.zdroje[f[0]] !== motiv.id)) { tlacitko.style.setProperty('--pd-' + f[1], 'none'); return; }
      tlacitko.style.setProperty('--px-' + f[1], a[0] + '%');
      tlacitko.style.setProperty('--py-' + f[1], a[1] + '%');
      tlacitko.style.setProperty('--pw-' + f[1], a[2] + '%');
      tlacitko.style.setProperty('--ph-' + f[1], a[3] + '%');
    });
    tlacitko.addEventListener('click', function () { karta.showModal(); });
    platno.appendChild(tlacitko);
  }

  var karta = document.createElement('dialog');
  karta.className = 'karta prasatko-karta';
  karta.setAttribute('aria-labelledby', 'prasatko-nadpis');
  karta.innerHTML =
    '<div class="karta__obsah">' +
      '<button class="karta__zavrit" type="button" aria-label="Zavřít"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '<h2 id="prasatko-nadpis">Zlaté prasátko</h2>' +
      '<div class="prasatko-karta__obrazek">' + OBRAZEK + '</div>' +
      '<p>Kdo na Štědrý den moc nejí a nechá si chuť na slavnostní večeři, uvidí zlaté prasátko. Tobě se to povedlo!</p>' +
      '<p>Ať tě štěstí provází celý příští rok. Veselé Vánoce!</p>' +
    '</div>';
  document.body.appendChild(karta);
  karta.querySelector('.karta__zavrit').addEventListener('click', function () { karta.close(); });
  karta.addEventListener('click', function (e) { if (e.target === karta) karta.close(); });

  ukaz();
  if (!tlacitko) {
    var hlidac = setInterval(function () { ukaz(); if (tlacitko) clearInterval(hlidac); }, 30000);
  }
})();
