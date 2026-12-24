/*
  Radar Ježíškových saní: jen na Štědrý den (český čas) otevřou saně v malbě místo dopisu radar.
    do 18:00   saně letí ze Severního pólu přes Evropu do Brna (tabulka CESTA)
    18–19 h    saně létají ulicemi centra Brna a rozvážejí dárky (assets/js/radar-trasa.js)
    po 19:00   dárky jsou rozvezené, saně letí zpět na Severní pól
  Mapa (assets/img/radar/brno.svg) i trasa jsou přímo na webu, z dat © přispěvatelé OpenStreetMap
  (ODbL); připravuje je nastroje/radar-mapa.py. Načtou se až po otevření radaru.
  Vyzkoušení: holasovi.net/?datum=2026-12-24T18:20
*/
(function () {
  'use strict';

  var H = window.HOLASOVI || {};
  var sane = document.querySelector('.sane');
  if (!sane || !H.kalendar || !H.ted || typeof HTMLDialogElement !== 'function') return;
  var dnes = H.kalendar.casVPraze(H.ted());
  if (dnes.mesic !== 12 || dnes.den !== 24) return;

  function cas(h, m) { return H.kalendar.casZPrahy(dnes.rok, 12, 24, h, m || 0, 0); }
  var PRILET = cas(18);
  var ODLET = cas(19);
  var MINUTA = 60000;

  // Cesta ze Severního pólu: [hodina, šířka, délka, místo, nad čím saně letí po tomto bodu]
  var CESTA = [
    [0,    90,    0,     'Severní pól', 'nad Severním ledovým oceánem'],
    [5,    66.50, 25.73, 'Laponsko',    'nad Finskem a Švédskem'],
    [10,   59.33, 18.07, 'Stockholm',   'nad Baltským mořem'],
    [13,   55.68, 12.57, 'Kodaň',       'nad Německem'],
    [15.5, 52.52, 13.40, 'Berlín',      'nad Saskem a Čechami'],
    [17,   50.08, 14.43, 'Praha',       'nad Vysočinou'],
    [18,   49.20, 16.61, 'Brno',        'nad Brnem']
  ];

  var trasa = null;       // window.HOLASOVI.radarTrasa po načtení
  var meritko = 0.6;      // pixelů na metr mapy
  var MERITKA = [0.12, 0.2, 0.3, 0.45, 0.6, 0.85, 1.2];
  var celaMapa = false;   // po 19:00 je vidět celá mapa s trasou
  var beh = 0;            // requestAnimationFrame
  var posledniText = 0;

  sane.setAttribute('aria-label', 'Kde jsou teď Ježíškovy saně?');
  sane.title = 'Kde jsou teď Ježíškovy saně?';

  // ---------- Okno radaru (jen pevné texty) ----------
  var okno = document.createElement('dialog');
  okno.className = 'karta radar';
  okno.id = 'radar';
  okno.setAttribute('aria-labelledby', 'radar-nadpis');
  okno.innerHTML =
    '<div class="karta__obsah">' +
      '<button class="karta__zavrit" type="button" aria-label="Zavřít"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '<h2 id="radar-nadpis">Radar Ježíškových saní</h2>' +
      '<div class="radar__mapa" aria-hidden="true">' +
        '<div class="radar__svet">' +
          '<img class="radar__podklad" alt="" width="8292" height="3981" decoding="async">' +
          '<svg class="radar__vrstva" xmlns="http://www.w3.org/2000/svg">' +
            '<g class="radar__mista"></g>' +
            '<path class="radar__stopa" d=""/>' +
            '<g class="radar__cil"><g class="radar__px"><circle class="radar__ping" r="18"/><circle r="6"/><text x="12" y="-10">Přílet v 18:00</text></g></g>' +
            '<g class="radar__letadlo"><g class="radar__px"><circle class="radar__ping" r="22"/><g class="radar__ikona"><g class="radar__houpani">' +
              '<path class="radar__otez" d="M-14 3 L14 -3"/>' +
              '<path class="radar__sob" d="M16 -4c3-2 8-2 11 0l2-4 1 1-1 4c2 0 3 1 3 3l-2 1-1-1-2 2v5h-2v-4h-6v4h-2v-5c-2-1-2-4-1-6z"/>' +
              '<circle class="radar__nos" cx="33" cy="0" r="1.6"/>' +
              '<path class="radar__paroh" d="M27 -8l-1-5M27 -10l2-3M30 -8l1-5M30 -10l-2-3"/>' +
              '<path class="radar__telo" d="M-24 -2c0-4 2-6 6-6h3l3-6h4l1 6h4c3 0 4 2 3 5l-2 6h-20c-2 0-2-3-2-5z"/>' +
              '<path class="radar__skluz" d="M-27 9h24c3 0 4-2 4-3"/>' +
              '<circle class="radar__hlava" cx="-12" cy="-14" r="3"/>' +
              '<path class="radar__cepice" d="M-15 -15l3-7 4 6z"/>' +
            '</g></g></g></g>' +
          '</svg>' +
        '</div>' +
        '<div class="radar__ovladani">' +
          '<button type="button" class="radar__zoom" data-krok="1" aria-label="Přiblížit">+</button>' +
          '<button type="button" class="radar__zoom" data-krok="-1" aria-label="Oddálit">−</button>' +
        '</div>' +
        '<p class="radar__zdroj">© přispěvatelé <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a></p>' +
        '<p class="radar__nacitani">Načítám mapu…</p>' +
      '</div>' +
      '<div class="radar__let">' +
        '<div class="radar__znak"><strong>HOHOHO</strong><span>let SANTA1</span></div>' +
        '<div class="radar__odkud"><b>NPL</b><span>Severní pól</span></div>' +
        '<div class="radar__prubeh"><span class="radar__pruh"><i></i></span></div>' +
        '<div class="radar__kam"><b>BRQ</b><span>Brno</span></div>' +
      '</div>' +
      '<p class="radar__stav" role="status"></p>' +
      '<dl class="radar__udaje">' +
        '<div><dt>Výška</dt><dd data-u="vyska"></dd></div>' +
        '<div><dt>Rychlost</dt><dd data-u="rychlost"></dd></div>' +
        '<div><dt>Kurz</dt><dd data-u="kurz"></dd></div>' +
        '<div><dt>Stroj</dt><dd>Sáně, 9 sobů</dd></div>' +
        '<div><dt>Registrace</dt><dd>OK-SOB</dd></div>' +
        '<div><dt>Squawk</dt><dd>2412</dd></div>' +
      '</dl>' +
      '<button class="radar__dopis" type="button" hidden>Ještě stihneš napsat dopis Ježíškovi</button>' +
    '</div>';
  document.body.appendChild(okno);

  var mapa = okno.querySelector('.radar__mapa');
  var svet = okno.querySelector('.radar__svet');
  var podklad = okno.querySelector('.radar__podklad');
  var vrstva = okno.querySelector('.radar__vrstva');
  var mista = okno.querySelector('.radar__mista');
  var stopa = okno.querySelector('.radar__stopa');
  var cil = okno.querySelector('.radar__cil');
  var letadlo = okno.querySelector('.radar__letadlo');
  var ikona = okno.querySelector('.radar__ikona');
  var pxLetadlo = letadlo.querySelector('.radar__px');
  var pxCil = cil.querySelector('.radar__px');
  var nacitani = okno.querySelector('.radar__nacitani');
  var pruh = okno.querySelector('.radar__pruh i');
  var stav = okno.querySelector('.radar__stav');
  var tlacitkoDopis = okno.querySelector('.radar__dopis');
  var udaje = {};
  Array.prototype.forEach.call(okno.querySelectorAll('[data-u]'), function (e) { udaje[e.getAttribute('data-u')] = e; });

  // ---------- Výpočty ----------
  function vzdalenostKm(a, b) {
    var r = Math.PI / 180;
    var d = Math.sin((b[0] - a[0]) * r / 2) * Math.sin((b[0] - a[0]) * r / 2) +
            Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) * Math.sin((b[1] - a[1]) * r / 2);
    return 6371 * 2 * Math.atan2(Math.sqrt(d), Math.sqrt(1 - d));
  }
  function kurzZeSouradnic(a, b) {
    var r = Math.PI / 180;
    var y = Math.sin((b[1] - a[1]) * r) * Math.cos(b[0] * r);
    var x = Math.cos(a[0] * r) * Math.sin(b[0] * r) - Math.sin(a[0] * r) * Math.cos(b[0] * r) * Math.cos((b[1] - a[1]) * r);
    return (Math.atan2(y, x) / r + 360) % 360;
  }
  function hodinyAMinuty(ms) {
    var m = Math.max(0, Math.ceil(ms / MINUTA));
    var h = Math.floor(m / 60);
    return (h ? h + ' h ' : '') + (m % 60) + ' min';
  }
  function cislo(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0'); }

  // poloha na cestě přes Evropu: { bod: [šířka, délka], kurz, rychlost (km/h), nad, zbyvaKm }
  function nadEvropou(t) {
    var h = (t - cas(0)) / 3600000;
    var i = 0;
    while (i < CESTA.length - 2 && h >= CESTA[i + 1][0]) i++;
    var a = CESTA[i], b = CESTA[i + 1];
    var f = Math.min(1, Math.max(0, (h - a[0]) / (b[0] - a[0])));
    var bod = [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    var zbyva = vzdalenostKm(bod, [b[1], b[2]]);
    for (var j = i + 1; j < CESTA.length - 1; j++) zbyva += vzdalenostKm([CESTA[j][1], CESTA[j][2]], [CESTA[j + 1][1], CESTA[j + 1][2]]);
    return {
      bod: bod,
      kurz: kurzZeSouradnic([a[1], a[2]], [b[1], b[2]]),
      rychlost: vzdalenostKm([a[1], a[2]], [b[1], b[2]]) / (b[0] - a[0]),
      nad: a[4],
      dalsi: b[3],
      zbyvaKm: zbyva
    };
  }

  // poloha nad Brnem v minutě m od 18:00: { x, y, dx, ulice, zastavka }
  function nadBrnem(m) {
    var b = trasa.body;
    var t = m * 10;
    var i = 0;
    while (i < b.length - 2 && t >= b[i + 1][2]) i++;
    var a = b[i], c = b[i + 1];
    var f = c[2] > a[2] ? Math.min(1, Math.max(0, (t - a[2]) / (c[2] - a[2]))) : 1;
    var zastavka = null;
    trasa.zastavky.forEach(function (z) { if (t >= z.od && t <= z.do && z.do > z.od) zastavka = z; });
    return {
      x: a[0] + (c[0] - a[0]) * f,
      y: a[1] + (c[1] - a[1]) * f,
      dx: c[0] - a[0], dy: c[1] - a[1],
      index: i,
      ulice: trasa.ulice[c[3]] || trasa.ulice[a[3]] || '',
      zastavka: zastavka
    };
  }

  // ---------- Kreslení ----------
  var smer = 1;   // 1 = saně letí doprava, -1 = doleva
  function umisti(x, y) {
    var w = mapa.clientWidth, h = mapa.clientHeight;
    var sw = trasa.sirka * meritko, sh = trasa.vyska * meritko;
    var tx = sw <= w ? (w - sw) / 2 : Math.min(0, Math.max(w - sw, w / 2 - x * meritko));
    var ty = sh <= h ? (h - sh) / 2 : Math.min(0, Math.max(h - sh, h / 2 - y * meritko));
    svet.style.width = sw + 'px';
    svet.style.height = sh + 'px';
    svet.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px)';
    var s = 'scale(' + (1 / meritko).toFixed(4) + ')';
    if (pxLetadlo.getAttribute('transform') !== s) { pxLetadlo.setAttribute('transform', s); pxCil.setAttribute('transform', s); }
  }

  function nakresliMista(dosud) {
    var html = '';
    trasa.zastavky.forEach(function (z) {
      var navstiveno = dosud >= z.od;
      html += '<g class="radar__misto' + (navstiveno ? ' radar__misto--hotovo' : '') + '" transform="translate(' + z.x + ' ' + z.y + ') scale(' + (1 / meritko).toFixed(4) + ')">' +
              '<circle r="4"/><text x="8" y="-7">' + z.nazev + '</text></g>';
    });
    if (mista.getAttribute('data-html') !== html) { mista.innerHTML = html; mista.setAttribute('data-html', html); }
  }

  function stopaDo(poloha) {
    var b = trasa.body, d = '';
    for (var i = 0; i <= poloha.index; i++) d += (i ? 'L' : 'M') + b[i][0] + ' ' + b[i][1];
    return d + 'L' + poloha.x.toFixed(1) + ' ' + poloha.y.toFixed(1);
  }

  function nastavText(e, text) { if (e.textContent !== text) e.textContent = text; }

  function snimek() {
    beh = 0;
    if (!okno.open) return;
    var t = H.ted();
    var vMinutach = (t - PRILET) / MINUTA;
    var pred = t < PRILET, po = t >= ODLET;
    var textyTed = t - posledniText > 900;
    if (textyTed) posledniText = t;

    pruh.style.width = (Math.min(1, Math.max(0, (t - cas(0)) / (PRILET - cas(0)))) * 100).toFixed(2) + '%';
    tlacitkoDopis.hidden = !pred || !(H.dopis && H.dopis.otevri);

    if (trasa) {
      var z = trasa.zastavky[0];
      if (pred) {
        letadlo.style.display = 'none';
        cil.style.display = '';
        cil.setAttribute('transform', 'translate(' + z.x + ' ' + z.y + ')');
        stopa.setAttribute('d', '');
        nakresliMista(-1);
        umisti(z.x, z.y);
      } else {
        var p = nadBrnem(Math.min(60, vMinutach));
        cil.style.display = 'none';
        if (po) {
          letadlo.style.display = 'none';
        } else {
          letadlo.style.display = '';
          if (Math.abs(p.dx) > 0.5) smer = p.dx < 0 ? -1 : 1;
          letadlo.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')');
          ikona.setAttribute('transform', 'scale(' + (smer * 0.85) + ' 0.85)');
        }
        stopa.setAttribute('d', stopaDo(p));
        nakresliMista(Math.min(600, vMinutach * 10));
        if (po && celaMapa) umisti(trasa.sirka / 2, trasa.vyska / 2);
        else umisti(p.x, p.y);
      }
    }

    if (textyTed) {
      if (pred) {
        var e = nadEvropou(t);
        nastavText(stav, 'Saně letí ' + e.nad + '. Do Brna zbývá ' + cislo(e.zbyvaKm) + ' km, přílet za ' + hodinyAMinuty(PRILET - t) + '.');
        nastavText(udaje.vyska, cislo(10700 + 40 * Math.sin(t / 20000)) + ' m');
        nastavText(udaje.rychlost, cislo(e.rychlost) + ' km/h');
        nastavText(udaje.kurz, Math.round(e.kurz) + '°');
      } else if (!po && trasa) {
        var q = nadBrnem(vMinutach);
        if (q.zastavka) {
          nastavText(stav, 'Ježíšek rozváží dárky: ' + q.zastavka.nazev + '. Konec rozvozu za ' + hodinyAMinuty(ODLET - t) + '.');
          nastavText(udaje.rychlost, '0 km/h');
          nastavText(udaje.vyska, cislo(28 + 2 * Math.sin(t / 3000)) + ' m');
        } else {
          nastavText(stav, 'Saně letí nad Brnem' + (q.ulice ? ': ' + q.ulice : '') + '. Konec rozvozu za ' + hodinyAMinuty(ODLET - t) + '.');
          nastavText(udaje.rychlost, String(trasa.rychlost).replace('.', ',') + ' km/h');
          nastavText(udaje.vyska, cislo(38 + 4 * Math.sin(t / 4000)) + ' m');
        }
        var k = (Math.atan2(q.dx, -q.dy) * 180 / Math.PI + 360) % 360;
        if (Math.abs(q.dx) + Math.abs(q.dy) > 0.5) nastavText(udaje.kurz, Math.round(k) + '°');
        else if (!udaje.kurz.textContent) nastavText(udaje.kurz, '—');
      } else if (!pred && !trasa) {
        nastavText(stav, 'Saně jsou nad Brnem a rozvážejí dárky.');
      } else {
        nastavText(stav, 'Dárky jsou rozvezené! Saně letí zpátky na Severní pól. Veselé Vánoce!');
        nastavText(udaje.vyska, '10\u00a0700 m');
        nastavText(udaje.rychlost, '1\u00a0200 km/h');
        nastavText(udaje.kurz, '0°');
      }
    }
    if (pred || !po) beh = requestAnimationFrame(snimek);
    else if (!trasa) beh = requestAnimationFrame(snimek);
  }

  function spust() { if (!beh) beh = requestAnimationFrame(snimek); }

  // ---------- Načtení mapy a trasy až po otevření ----------
  var nacitaSe = false;
  function nactiData() {
    if (nacitaSe) return;
    nacitaSe = true;
    podklad.onload = function () { mapa.classList.add('radar__mapa--hotovo'); };
    podklad.onerror = function () { nastavText(nacitani, 'Mapu se nepodařilo načíst.'); };
    podklad.src = 'assets/img/radar/brno.svg';
    var s = document.createElement('script');
    s.src = 'assets/js/radar-trasa.js';
    s.onload = function () {
      var t = H.radarTrasa;
      if (!t || !t.body || !t.body.length || !t.zastavky) return;
      trasa = t;
      vrstva.setAttribute('viewBox', '0 0 ' + t.sirka + ' ' + t.vyska);
      podklad.width = t.sirka;
      podklad.height = t.vyska;
      celaMapa = H.ted() >= ODLET;
      if (celaMapa) meritko = vychoziCelaMapa();
      posledniText = 0;
      spust();
    };
    s.onerror = function () { nastavText(nacitani, 'Mapu se nepodařilo načíst.'); };
    document.head.appendChild(s);
  }

  function vychoziCelaMapa() {
    return Math.min(mapa.clientWidth / trasa.sirka, mapa.clientHeight / trasa.vyska);
  }

  Array.prototype.forEach.call(okno.querySelectorAll('.radar__zoom'), function (b) {
    b.addEventListener('click', function () {
      var krok = +b.getAttribute('data-krok');
      var i = 0;
      while (i < MERITKA.length - 1 && MERITKA[i] < meritko - 0.001) i++;
      if (krok < 0 && MERITKA[i] > meritko + 0.001) i--;
      meritko = MERITKA[Math.min(MERITKA.length - 1, Math.max(0, i + krok))];
      if (trasa) meritko = Math.max(meritko, Math.min(vychoziCelaMapa(), MERITKA[0]));
      celaMapa = false;
      posledniText = 0;
      spust();
      if (H.ted() >= ODLET) snimek();
    });
  });

  window.addEventListener('resize', function () { if (okno.open) { spust(); if (H.ted() >= ODLET) snimek(); } });

  function otevri() {
    okno.showModal();
    posledniText = 0;
    nactiData();
    spust();
  }
  okno.querySelector('.karta__zavrit').addEventListener('click', function () { okno.close(); });
  okno.addEventListener('click', function (e) { if (e.target === okno) okno.close(); });
  okno.addEventListener('close', function () { if (beh) { cancelAnimationFrame(beh); beh = 0; } });
  tlacitkoDopis.addEventListener('click', function () {
    okno.close();
    if (H.dopis && H.dopis.otevri) H.dopis.otevri();
  });

  H.radar = { otevri: otevri };
})();
