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
  var POLOHA = { 'vanoce': { ctverec: [60, 80, 10, 7], vyska: [60, 73, 14, 5.5], panorama: [72, 74, 4.5, 11] } };
  var OD_HODINY = 16;
  if (!platno || !motiv || !POLOHA[motiv.id] || !H.kalendar || !H.ted || typeof HTMLDialogElement !== 'function') return;

  function jeCas() {
    var c = H.kalendar.casVPraze(H.ted());
    return c.mesic === 12 && c.den === 24 && c.hodina >= OD_HODINY;
  }
  var dnes = H.kalendar.casVPraze(H.ted());
  if (dnes.mesic !== 12 || dnes.den !== 24) return;

  var OBRAZEK =
    '<svg viewBox="0 0 140 100" aria-hidden="true">' +
      '<defs><radialGradient id="prasatko-zlato" cx="0.4" cy="0.3" r="0.8">' +
        '<stop offset="0" stop-color="#fff6c8"/><stop offset="0.45" stop-color="#f6c94e"/><stop offset="1" stop-color="#a8700f"/>' +
      '</radialGradient></defs>' +
      '<g fill="url(#prasatko-zlato)" stroke="#8a5a0c" stroke-width="1.5">' +
        '<rect x="42" y="72" width="9" height="20" rx="4"/><rect x="58" y="74" width="9" height="19" rx="4"/>' +
        '<rect x="80" y="74" width="9" height="19" rx="4"/><rect x="94" y="72" width="9" height="20" rx="4"/>' +
        '<path d="M28 50c-9-3-10-13-3-14 6-1 6 8-1 9" fill="none" stroke-width="3" stroke-linecap="round"/>' +
        '<ellipse cx="68" cy="56" rx="42" ry="27"/>' +
        '<path d="M97 30l4-14 12 13z"/>' +
        '<circle cx="106" cy="46" r="20"/>' +
        '<ellipse cx="124" cy="52" rx="9" ry="7.5"/>' +
      '</g>' +
      '<circle cx="121" cy="51" r="1.6" fill="#7a4a06"/><circle cx="127" cy="51" r="1.6" fill="#7a4a06"/>' +
      '<circle cx="110" cy="41" r="2.4" fill="#3a2404"/><circle cx="110.8" cy="40.2" r="0.8" fill="#fff"/>' +
      '<path d="M50 40c8-8 26-9 36-3" fill="none" stroke="#fffbe0" stroke-width="3" stroke-linecap="round" opacity="0.7"/>' +
      '<path class="prasatko__jiskra" d="M20 18l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>' +
      '<path class="prasatko__jiskra" d="M84 4l1.6 4.4 4.4 1.6-4.4 1.6L84 16l-1.6-4.4L78 10l4.4-1.6z"/>' +
      '<path class="prasatko__jiskra" d="M132 18l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4z"/>' +
    '</svg>';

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
      '<div class="prasatko-karta__obrazek">' + OBRAZEK.replace('prasatko-zlato', 'prasatko-zlato-2').replace('url(#prasatko-zlato)', 'url(#prasatko-zlato-2)') + '</div>' +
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
