/*
  Radar Ježíškových saní: jen na Štědrý den (český čas) otevřou saně v malbě místo dopisu radar.
  Ježíšek chodí za tmy, a tak letí od východu na západ a je vždy tam, kde je právě kolem 18:00
  místního času (tabulka CESTA, časy v českém čase):
    3:00        odlet ze Severního pólu
    5:00–17:00  kličkuje od severu k jihu: Vánoční ostrov, Auckland, Sydney, Tokio, Jakutsk, Peking,
                Singapur, Bangkok, Novosibirsk, Dillí, Maledivy, Dubaj, Moskva, Nairobi, Kapské Město
    18–19 h     let ulicemi Brna (trasa assets/js/radar-trasa.js na mapě assets/img/radar/brno.svg)
    19:45–24:00 Lagos, Londýn, Reykjavík, Rio de Janeiro, New York
  Mapy jsou přímo na webu: Brno z dat © přispěvatelé OpenStreetMap (ODbL), svět z Natural Earth
  (volné dílo); připravuje je nastroje/radar-mapa.py. Načtou se až po otevření radaru.
  Vyzkoušení: holasovi.net/?datum=2026-12-24T18:20 (hodiny běží od zadaného okamžiku)
*/
(function () {
  'use strict';

  var H = window.HOLASOVI || {};
  var sane = document.querySelector('.sane');
  if (!sane || !H.kalendar || !H.ted || typeof HTMLDialogElement !== 'function') return;
  var dnes = H.kalendar.casVPraze(H.ted());
  if (dnes.mesic !== 12 || dnes.den !== 24) return;

  function cas(h) {
    var hod = Math.floor(h), min = Math.round((h - hod) * 60);
    return H.kalendar.casZPrahy(dnes.rok, 12, 24, hod, min, 0);
  }
  var HODINA = 3600000;
  var BRNO = [49.20, 16.61];

  // Zastávky: [čas (hodina českého času), šířka, délka, název, „z …“, „do …“, „v …“].
  // Saně kličkují od severu k jihu a zpět (Rusko, Austrálie, Indie, Afrika, Island, Brazílie)
  // a mezi zastávkami letí po plynulých obloucích (křivka Catmull-Rom), ne po přímkách.
  var ZASTAVKY = [
    [3,     90,     -170,   'Severní pól',     'ze Severního pólu',    'na Severní pól',    'na Severním pólu'],
    [5,     1.87,   -157.4, 'Vánoční ostrov',  'z Vánočního ostrova',  'na Vánoční ostrov', 'na Vánočním ostrově'],
    [6,     -36.85, 174.76, 'Auckland',        'z Aucklandu',          'do Aucklandu',      'v Aucklandu'],
    [7.5,   -33.87, 151.21, 'Sydney',          'ze Sydney',            'do Sydney',         'v Sydney'],
    [9,     35.68,  139.69, 'Tokio',           'z Tokia',              'do Tokia',          'v Tokiu'],
    [10,    62.03,  129.73, 'Jakutsk',         'z Jakutska',           'do Jakutska',       'v Jakutsku'],
    [10.75, 39.90,  116.40, 'Peking',          'z Pekingu',            'do Pekingu',        'v Pekingu'],
    [11.75, 1.35,   103.82, 'Singapur',        'ze Singapuru',         'do Singapuru',      'v Singapuru'],
    [12.25, 13.75,  100.50, 'Bangkok',         'z Bangkoku',           'do Bangkoku',       'v Bangkoku'],
    [13,    55.03,  82.92,  'Novosibirsk',     'z Novosibirsku',       'do Novosibirsku',   'v Novosibirsku'],
    [13.75, 28.61,  77.21,  'Dillí',           'z Dillí',              'do Dillí',          'v Dillí'],
    [14.5,  4.18,   73.51,  'Maledivy',        'z Malediv',            'na Maledivy',       'na Maledivách'],
    [15,    25.20,  55.27,  'Dubaj',           'z Dubaje',             'do Dubaje',         'v Dubaji'],
    [15.75, 55.76,  37.62,  'Moskva',          'z Moskvy',             'do Moskvy',         'v Moskvě'],
    [16.5,  -1.29,  36.82,  'Nairobi',         'z Nairobi',            'do Nairobi',        'v Nairobi'],
    [17,    -33.92, 18.42,  'Kapské Město',    'z Kapského Města',     'do Kapského Města', 'v Kapském Městě'],
    [18,    BRNO[0], BRNO[1], 'Brno',          'z Brna',               'do Brna',           'v Brně'],
    [19.75, 6.52,   3.38,   'Lagos',           'z Lagosu',             'do Lagosu',         'v Lagosu'],
    [20.5,  51.51,  -0.13,  'Londýn',          'z Londýna',            'do Londýna',        'v Londýně'],
    [21,    64.15,  -21.94, 'Reykjavík',       'z Reykjavíku',         'do Reykjavíku',     'v Reykjavíku'],
    [22.5,  -22.91, -43.17, 'Rio de Janeiro',  'z Ria de Janeiro',     'do Ria de Janeiro', 'v Riu de Janeiro'],
    [24,    40.71,  -74.01, 'New York',        'z New Yorku',          'do New Yorku',      'v New Yorku']
  ];
  var STANI = 0.08;   // na každé zastávce saně krouží ± 5 minut kolem plánovaného času
  // CESTA: [od, do, šířka, délka, název, „z …“, „do …“, „v …“, plánovaný čas]
  var CESTA = ZASTAVKY.map(function (z, i) {
    var od = z[0] - STANI, doo = z[0] + STANI;
    if (i === 0) { od = 0; doo = z[0]; }
    if (z[3] === 'Brno') { od = 18; doo = 19; }
    if (i === ZASTAVKY.length - 1) doo = 24.5;
    return [od, doo, z[1], z[2], z[3], z[4], z[5], z[6], z[0]];
  });
  var I_BRNO = 0;
  while (CESTA[I_BRNO][4] !== 'Brno') I_BRNO++;
  var PRILET = cas(18);
  var KRUH_M = 25, KRUH_S = 40;   // kroužení nad zastávkou v Brně: poloměr v metrech, sekund na kruh
  var ODLET = cas(19);

  var trasa = null;       // window.HOLASOVI.radarTrasa po načtení
  var scena = '';         // 'svet' nebo 'brno'
  var rucne = false;      // návštěvník si přepnul mapu sám
  var faze = '';
  var beh = 0;
  var posledniText = 0;

  sane.setAttribute('aria-label', 'Kde jsou teď Ježíškovy saně?');
  sane.title = 'Kde jsou teď Ježíškovy saně?';

  var IKONA =
    '<g class="radar__px"><circle class="radar__ping" r="22"/><g class="radar__ikona"><g class="radar__houpani">' +
      '<path class="radar__otez" d="M-14 3 L14 -3"/>' +
      '<path class="radar__sob" d="M16 -4c3-2 8-2 11 0l2-4 1 1-1 4c2 0 3 1 3 3l-2 1-1-1-2 2v5h-2v-4h-6v4h-2v-5c-2-1-2-4-1-6z"/>' +
      '<circle class="radar__nos" cx="33" cy="0" r="1.6"/>' +
      '<path class="radar__paroh" d="M27 -8l-1-5M27 -10l2-3M30 -8l1-5M30 -10l-2-3"/>' +
      '<path class="radar__telo" d="M-24 -2c0-4 2-6 6-6h3l3-6h4l1 6h4c3 0 4 2 3 5l-2 6h-20c-2 0-2-3-2-5z"/>' +
      '<path class="radar__skluz" d="M-27 9h24c3 0 4-2 4-3"/>' +
      '<circle class="radar__hlava" cx="-12" cy="-14" r="3"/>' +
      '<path class="radar__cepice" d="M-15 -15l3-7 4 6z"/>' +
    '</g></g></g>';
  function vrstvaHtml(nazev) {
    return '<div class="radar__svet" data-scena="' + nazev + '">' +
      '<img class="radar__podklad" alt="" decoding="async">' +
      '<svg class="radar__vrstva" xmlns="http://www.w3.org/2000/svg">' +
        '<g class="radar__mista"></g><path class="radar__stopa" d=""/>' +
        '<g class="radar__cil" style="display:none"><g class="radar__px"><circle class="radar__ping" r="18"/><circle r="6"/><text x="12" y="-10"></text></g></g>' +
        '<g class="radar__letadlo" style="display:none">' + IKONA + '</g>' +
      '</svg></div>';
  }

  // ---------- Okno radaru (jen pevné texty) ----------
  var okno = document.createElement('dialog');
  okno.className = 'karta radar';
  okno.id = 'radar';
  okno.setAttribute('aria-labelledby', 'radar-nadpis');
  okno.innerHTML =
    '<div class="karta__obsah">' +
      '<button class="karta__zavrit" type="button" aria-label="Zavřít"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '<h2 id="radar-nadpis">Radar Ježíškových saní</h2>' +
      '<div class="radar__mapa">' +
        vrstvaHtml('svet') + vrstvaHtml('brno') +
        '<div class="radar__prepinac" role="group" aria-label="Mapa">' +
          '<button type="button" data-scena="svet">Svět</button><button type="button" data-scena="brno">Brno</button>' +
        '</div>' +
        '<div class="radar__ovladani">' +
          '<button type="button" class="radar__zoom" data-krok="1" aria-label="Přiblížit">+</button>' +
          '<button type="button" class="radar__zoom" data-krok="-1" aria-label="Oddálit">−</button>' +
        '</div>' +
        '<p class="radar__zdroj"></p>' +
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
  var nacitani = okno.querySelector('.radar__nacitani');
  var zdroj = okno.querySelector('.radar__zdroj');
  var pruh = okno.querySelector('.radar__pruh i');
  var stav = okno.querySelector('.radar__stav');
  var tlacitkoDopis = okno.querySelector('.radar__dopis');
  var udaje = {};
  Array.prototype.forEach.call(okno.querySelectorAll('[data-u]'), function (e) { udaje[e.getAttribute('data-u')] = e; });

  function vrstva(nazev, sirka, vyska, meritka, src, popisZdroje) {
    var koren = okno.querySelector('.radar__svet[data-scena="' + nazev + '"]');
    return {
      nazev: nazev, koren: koren, sirka: sirka, vyska: vyska, meritka: meritka, meritko: 0, src: src, zdroj: popisZdroje,
      podklad: koren.querySelector('.radar__podklad'),
      svg: koren.querySelector('.radar__vrstva'),
      mista: koren.querySelector('.radar__mista'),
      stopa: koren.querySelector('.radar__stopa'),
      cil: koren.querySelector('.radar__cil'),
      letadlo: koren.querySelector('.radar__letadlo'),
      ikona: koren.querySelector('.radar__ikona'),
      px: koren.querySelectorAll('.radar__px'),
      smer: 1, nacteno: false
    };
  }
  var SVET = vrstva('svet', 3600, 1470, null, 'assets/img/radar/svet.svg', 'Mapa: Natural Earth');
  var MESTO = vrstva('brno', 8292, 3981, [0.12, 0.2, 0.3, 0.45, 0.6, 0.85, 1.2], 'assets/img/radar/brno.svg',
                     '© přispěvatelé <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>');
  [SVET, MESTO].forEach(function (v) { v.svg.setAttribute('viewBox', '0 0 ' + v.sirka + ' ' + v.vyska); });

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
    var m = Math.max(0, Math.ceil(ms / 60000));
    var h = Math.floor(m / 60);
    return (h ? h + ' h ' : '') + (m % 60) + ' min';
  }
  function cislo(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0'); }
  function cas2(h) { var hod = Math.floor(h), min = Math.round((h - hod) * 60); return hod + ':' + (min < 10 ? '0' : '') + min; }
  function delka(a, b) { var d = b - a; while (d > 180) d -= 360; while (d < -180) d += 360; return d; }
  function normal(l) { while (l >= 180) l -= 360; while (l < -180) l += 360; return l; }
  function bod(i) { return [CESTA[i][2], CESTA[i][3]]; }
  function prilet(c) { return c[8]; }   // plánovaný čas zastávky

  // body trasy v rovině mapy světa (x = (délka + 180) × 10, y = (90 − šířka) × 10), délka bez skoků přes datovou hranici
  var BODY = [];
  (function () {
    var lon = CESTA[0][3];
    CESTA.forEach(function (c, i) { if (i) lon += delka(CESTA[i - 1][3], c[3]); BODY.push([(lon + 180) * 10, (90 - c[2]) * 10]); });
  })();
  // oblouk mezi zastávkami i a i + 1 (Catmull-Rom), f od 0 do 1
  function oblouk(i, f) {
    var p0 = BODY[Math.max(0, i - 1)], p1 = BODY[i], p2 = BODY[i + 1], p3 = BODY[Math.min(BODY.length - 1, i + 2)];
    var f2 = f * f, f3 = f2 * f;
    return [0, 1].map(function (k) {
      return 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * f3);
    });
  }
  function naSouradnice(p) { return [Math.max(-89.9, Math.min(90, 90 - p[1] / 10)), normal(p[0] / 10 - 180)]; }
  function useku(i) { return CESTA[i + 1][0] - CESTA[i][1]; }   // hodin letu mezi zastávkami i a i + 1

  // poloha na cestě kolem světa v hodině h: { lat, lon, x, y, dx, i (poslední navštívené místo), zastavka, kurz, rychlost }
  function kolemSveta(h) {
    var i = 0;
    while (i < CESTA.length - 1 && h >= CESTA[i + 1][0]) i++;
    var a = CESTA[i];
    if (h <= a[1] || i === CESTA.length - 1) {
      return { lat: a[2], lon: a[3], x: svetXY(a[2], a[3])[0], y: svetXY(a[2], a[3])[1], dx: 0, i: i, zastavka: true, kurz: 0, rychlost: 0 };
    }
    var f = (h - a[1]) / useku(i);
    var df = (1 / 60) / useku(i);
    var p = oblouk(i, f), q = oblouk(i, Math.min(1, f + df));
    if (f + df > 1) { p = oblouk(i, 1 - df); q = oblouk(i, 1); }
    var ted = naSouradnice(oblouk(i, f)), za = naSouradnice(q), pred = naSouradnice(p);
    var xy = svetXY(ted[0], ted[1]);
    return {
      lat: ted[0], lon: ted[1], x: xy[0], y: xy[1], dx: q[0] - p[0], i: i, zastavka: false,
      kurz: kurzZeSouradnic(pred, za),
      rychlost: vzdalenostKm(pred, za) * 60
    };
  }
  function svetXY(lat, lon) { return [(normal(lon) + 180) * 10, (90 - lat) * 10]; }

  // poloha nad Brnem v minutě m od 18:00
  function nadBrnem(m) {
    var b = trasa.body, t = m * 10, i = 0;
    while (i < b.length - 2 && t >= b[i + 1][2]) i++;
    var a = b[i], c = b[i + 1];
    var f = c[2] > a[2] ? Math.min(1, Math.max(0, (t - a[2]) / (c[2] - a[2]))) : 1;
    var zastavka = null;
    trasa.zastavky.forEach(function (z) { if (t >= z.od && t <= z.do && z.do > z.od) zastavka = z; });
    var x = a[0] + (c[0] - a[0]) * f, y = a[1] + (c[1] - a[1]) * f, dx = c[0] - a[0], dy = c[1] - a[1];
    if (zastavka) {
      // na zastávce saně krouží nad místem (kruh KRUH_M metrů za KRUH_S sekund)
      var u = m * 60 / KRUH_S * 2 * Math.PI;
      x = zastavka.x + KRUH_M * Math.cos(u);
      y = zastavka.y + KRUH_M * Math.sin(u);
      dx = -Math.sin(u);
      dy = Math.cos(u);
    }
    return { x: x, y: y, dx: dx, dy: dy, index: i, ulice: trasa.ulice[c[3]] || trasa.ulice[a[3]] || '', zastavka: zastavka };
  }

  // ---------- Kreslení ----------
  function vychoziMeritko(v) {
    var w = mapa.clientWidth, h = mapa.clientHeight, fit = Math.min(w / v.sirka, h / v.vyska);
    if (v === SVET) return Math.max(fit, w / 1500);
    return 0.6;
  }
  function meritkaVrstvy(v) {
    var w = mapa.clientWidth, h = mapa.clientHeight, fit = Math.min(w / v.sirka, h / v.vyska);
    if (v === SVET) return [fit, w / 2400, w / 1500, w / 900, w / 500].filter(function (m) { return m >= fit - 1e-6; });
    return v.meritka.filter(function (m) { return m >= Math.min(fit, v.meritka[0]); });
  }
  function umisti(v, x, y) {
    if (!v.meritko) v.meritko = vychoziMeritko(v);
    var m = v.meritko, w = mapa.clientWidth, h = mapa.clientHeight;
    var sw = v.sirka * m, sh = v.vyska * m;
    var tx = sw <= w ? (w - sw) / 2 : Math.min(0, Math.max(w - sw, w / 2 - x * m));
    var ty = sh <= h ? (h - sh) / 2 : Math.min(0, Math.max(h - sh, h / 2 - y * m));
    v.koren.style.width = sw + 'px';
    v.koren.style.height = sh + 'px';
    v.koren.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px)';
    var s = 'scale(' + (1 / m).toFixed(5) + ')';
    Array.prototype.forEach.call(v.px, function (e) { if (e.getAttribute('transform') !== s) e.setAttribute('transform', s); });
  }
  function nakresliMista(v, mista) {
    if (!v.meritko) v.meritko = vychoziMeritko(v);
    var s = (1 / v.meritko).toFixed(5), html = '';
    mista.forEach(function (z) {
      html += '<g class="radar__misto' + (z.hotovo ? ' radar__misto--hotovo' : '') + '" transform="translate(' + Math.round(z.x) + ' ' + Math.round(z.y) + ') scale(' + s + ')">' +
              '<circle r="4"/><text x="8" y="-7">' + z.nazev + '</text></g>';
    });
    if (v.mista.getAttribute('data-html') !== html) { v.mista.innerHTML = html; v.mista.setAttribute('data-html', html); }
  }
  function ukazLetadlo(v, x, y, dx) {
    v.letadlo.style.display = '';
    if (Math.abs(dx) > 1e-6) v.smer = dx < 0 ? -1 : 1;
    v.letadlo.setAttribute('transform', 'translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ')');
    v.ikona.setAttribute('transform', 'scale(' + (v.smer * 0.85) + ' 0.85)');
  }
  function ukazCil(v, x, y, text) {
    v.cil.style.display = '';
    v.cil.setAttribute('transform', 'translate(' + Math.round(x) + ' ' + Math.round(y) + ')');
    var t = v.cil.querySelector('text');
    if (t.textContent !== text) t.textContent = text;
  }

  // stopa kolem světa od odletu do hodiny h (při přechodu přes datovou hranici se čára přeruší)
  function stopaSvet(h) {
    var d = '', px = null;
    function pridej(p) {
      var x = ((p[0] % 3600) + 3600) % 3600;
      d += (px === null || Math.abs(x - px) > 1800 ? 'M' : 'L') + x.toFixed(1) + ' ' + p[1].toFixed(1);
      px = x;
    }
    for (var i = 0; i < CESTA.length - 1; i++) {
      if (h <= CESTA[i][1]) break;
      var konec = Math.min(1, (h - CESTA[i][1]) / useku(i));
      for (var k = 0; k <= 40; k++) pridej(oblouk(i, konec * k / 40));
      if (konec < 1) break;
    }
    return d;
  }
  function stopaBrno(p) {
    var b = trasa.body, d = '';
    for (var i = 0; i <= p.index; i++) d += (i ? 'L' : 'M') + b[i][0] + ' ' + b[i][1];
    return d + 'L' + p.x.toFixed(1) + ' ' + p.y.toFixed(1);
  }

  function nastavText(e, text) { if (e.textContent !== text) e.textContent = text; }

  function zvolScenu(nova) {
    scena = nova;
    SVET.koren.style.display = nova === 'svet' ? '' : 'none';
    MESTO.koren.style.display = nova === 'brno' ? '' : 'none';
    Array.prototype.forEach.call(okno.querySelectorAll('.radar__prepinac button'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-scena') === nova));
    });
    var v = nova === 'svet' ? SVET : MESTO;
    zdroj.innerHTML = v.zdroj;
    mapa.classList.toggle('radar__mapa--hotovo', v.nacteno);
    nactiVrstvu(v);
  }

  function snimek() {
    beh = 0;
    if (!okno.open) return;
    var t = H.ted();
    var h = (t - cas(0)) / HODINA;
    var vBrne = t >= PRILET && t < ODLET;
    var fazeTed = t < PRILET ? 'pred' : vBrne ? 'brno' : 'po';
    if (fazeTed !== faze) { faze = fazeTed; posledniText = 0; if (!rucne) zvolScenu(vBrne ? 'brno' : 'svet'); }
    var textyTed = t - posledniText > 900;
    if (textyTed) posledniText = t;

    pruh.style.width = (Math.min(1, Math.max(0, (h - 3) / 15)) * 100).toFixed(2) + '%';
    tlacitkoDopis.hidden = t >= PRILET || !(H.dopis && H.dopis.otevri);

    var s = kolemSveta(h);
    // ---- svět
    if (scena === 'svet') {
      var mista = CESTA.slice(1).filter(function (c) { return c[4] !== 'Brno' || t >= PRILET; }).map(function (c) {
        var p = svetXY(c[2], c[3]);
        return { x: p[0], y: p[1], nazev: c[4], hotovo: h >= c[0] };
      });
      var pol = svetXY(90, CESTA[0][3]);
      mista.unshift({ x: pol[0], y: pol[1] + 4, nazev: 'Severní pól', hotovo: true });
      nakresliMista(SVET, mista);
      SVET.stopa.setAttribute('d', stopaSvet(h));
      var p = [s.x, s.y];
      if (vBrne) p = svetXY(BRNO[0], BRNO[1]);
      if (h < 3) SVET.letadlo.style.display = 'none';
      else ukazLetadlo(SVET, p[0], p[1], s.zastavka ? 0 : s.dx);
      if (t < PRILET) { var c2 = svetXY(BRNO[0], BRNO[1]); ukazCil(SVET, c2[0], c2[1], 'Brno 18:00'); }
      else SVET.cil.style.display = 'none';
      umisti(SVET, p[0], p[1]);
    }
    // ---- Brno
    if (scena === 'brno' && trasa) {
      var z = trasa.zastavky[0];
      if (t < PRILET) {
        MESTO.letadlo.style.display = 'none';
        ukazCil(MESTO, z.x, z.y, 'Přílet v 18:00');
        MESTO.stopa.setAttribute('d', '');
        nakresliMista(MESTO, trasa.zastavky.map(function (q) { return { x: q.x, y: q.y, nazev: q.nazev, hotovo: false }; }));
        umisti(MESTO, z.x, z.y);
      } else {
        var minut = Math.min(60, (t - PRILET) / 60000);
        var q = nadBrnem(minut);
        MESTO.cil.style.display = 'none';
        if (vBrne) ukazLetadlo(MESTO, q.x, q.y, q.zastavka || Math.abs(q.dx) > 0.5 ? q.dx : 0);
        else MESTO.letadlo.style.display = 'none';
        MESTO.stopa.setAttribute('d', stopaBrno(q));
        nakresliMista(MESTO, trasa.zastavky.map(function (r) { return { x: r.x, y: r.y, nazev: r.nazev, hotovo: minut * 10 >= r.od }; }));
        umisti(MESTO, vBrne ? q.x : trasa.sirka / 2, vBrne ? q.y : trasa.vyska / 2);
      }
    }

    if (textyTed) {
      var dalsi = CESTA[Math.min(CESTA.length - 1, s.i + 1)];
      var ted = CESTA[s.i];
      if (h < 3) {
        nastavText(stav, 'Ježíšek se chystá na Severním pólu a nakládá dárky. Odlet ve 3:00, do Brna přiletí v 18:00.');
        nastavText(udaje.vyska, '0 m');
        nastavText(udaje.rychlost, '0 km/h');
        nastavText(udaje.kurz, '—');
      } else if (vBrne && trasa) {
        var q2 = nadBrnem((t - PRILET) / 60000);
        if (q2.zastavka) {
          nastavText(stav, 'Ježíšek rozváží dárky v Brně: ' + q2.zastavka.nazev + '. Konec rozvozu za ' + hodinyAMinuty(ODLET - t) + '.');
          nastavText(udaje.rychlost, cislo(2 * Math.PI * KRUH_M / KRUH_S * 3.6) + ' km/h');
          nastavText(udaje.vyska, cislo(28 + 2 * Math.sin(t / 3000)) + ' m');
        } else {
          nastavText(stav, 'Saně letí nad Brnem' + (q2.ulice ? ': ' + q2.ulice : '') + '. Konec rozvozu za ' + hodinyAMinuty(ODLET - t) + '.');
          nastavText(udaje.rychlost, String(trasa.rychlost).replace('.', ',') + ' km/h');
          nastavText(udaje.vyska, cislo(38 + 4 * Math.sin(t / 4000)) + ' m');
        }
        var k = (Math.atan2(q2.dx, -q2.dy) * 180 / Math.PI + 360) % 360;
        if (Math.abs(q2.dx) + Math.abs(q2.dy) > 0.5) nastavText(udaje.kurz, Math.round(k) + '°');
        else if (!udaje.kurz.textContent || udaje.kurz.textContent === '0°') nastavText(udaje.kurz, '—');
      } else if (vBrne) {
        nastavText(stav, 'Saně jsou nad Brnem a rozvážejí dárky.');
      } else {
        var doBrna = t < PRILET ? ' Do Brna přiletí za ' + hodinyAMinuty(PRILET - t) + '.' : '';
        if (s.zastavka && s.i === CESTA.length - 1) {
          nastavText(stav, 'Ježíšek rozváží dárky ' + ted[7] + ' a pak se vrátí ' + CESTA[0][6] + '. Veselé Vánoce!');
        } else if (s.zastavka) {
          nastavText(stav, 'Ježíšek právě rozváží dárky ' + ted[7] + '.' + doBrna);
        } else {
          var km = t < PRILET ? ' Do Brna zbývá ' + cislo(zbyvaDoBrna(s)) + ' km.' : '';
          nastavText(stav, 'Saně letí ' + ted[5] + ' ' + dalsi[6] + ' (přílet v ' + cas2(prilet(dalsi)) + ').' + km + doBrna +
                     (t >= ODLET ? ' Dárky v Brně jsou rozvezené.' : ''));
        }
        // na zastávce saně krouží nad městem: kurz se otáčí jednou za 2 minuty
        nastavText(udaje.vyska, s.zastavka ? '300 m' : cislo(10700 + 40 * Math.sin(t / 20000)) + ' m');
        nastavText(udaje.rychlost, s.zastavka ? '40 km/h' : cislo(s.rychlost) + ' km/h');
        nastavText(udaje.kurz, Math.round(s.zastavka ? (t / 120000 * 360 + 90) % 360 : s.kurz) + '°');
      }
    }
    beh = requestAnimationFrame(snimek);
  }

  // zbývající vzdálenost do Brna po obloucích trasy
  function zbyvaDoBrna(s) {
    var km = 0, posl = [s.lat, s.lon];
    for (var j = s.i; j < I_BRNO; j++) {
      var od = j === s.i && !s.zastavka ? (H.ted() - cas(0)) / HODINA - CESTA[j][1] : 0;
      var f0 = Math.max(0, Math.min(1, od / useku(j)));
      for (var k = 1; k <= 30; k++) {
        var b = naSouradnice(oblouk(j, f0 + (1 - f0) * k / 30));
        km += vzdalenostKm(posl, b);
        posl = b;
      }
    }
    return km;
  }

  function spust() { if (!beh) beh = requestAnimationFrame(snimek); }

  // ---------- Načtení map až po otevření ----------
  var trasaSeNacita = false;
  function nactiVrstvu(v) {
    if (!v.podklad.getAttribute('src')) {
      v.podklad.onload = function () { v.nacteno = true; if ((scena === 'svet' ? SVET : MESTO) === v) mapa.classList.add('radar__mapa--hotovo'); };
      v.podklad.onerror = function () { nastavText(nacitani, 'Mapu se nepodařilo načíst.'); };
      v.podklad.src = v.src;
    }
    if (v === MESTO && !trasaSeNacita) {
      trasaSeNacita = true;
      var s = document.createElement('script');
      s.src = 'assets/js/radar-trasa.js';
      s.onload = function () {
        var t = H.radarTrasa;
        if (t && t.body && t.body.length && t.zastavky) { trasa = t; posledniText = 0; }
      };
      s.onerror = function () { nastavText(nacitani, 'Mapu se nepodařilo načíst.'); };
      document.head.appendChild(s);
    }
  }

  Array.prototype.forEach.call(okno.querySelectorAll('.radar__prepinac button'), function (b) {
    b.addEventListener('click', function () { rucne = true; zvolScenu(b.getAttribute('data-scena')); });
  });
  Array.prototype.forEach.call(okno.querySelectorAll('.radar__zoom'), function (b) {
    b.addEventListener('click', function () {
      var v = scena === 'svet' ? SVET : MESTO;
      var m = meritkaVrstvy(v), i = 0;
      while (i < m.length - 1 && m[i] < v.meritko - 1e-6) i++;
      if (+b.getAttribute('data-krok') < 0 && m[i] > v.meritko + 1e-6) i--;
      v.meritko = m[Math.min(m.length - 1, Math.max(0, i + +b.getAttribute('data-krok')))];
    });
  });

  function otevri() {
    okno.showModal();
    posledniText = 0;
    rucne = false;
    faze = '';
    nactiVrstvu(MESTO);   // trasa Brna se hodí i pro světovou mapu po 18:00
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
