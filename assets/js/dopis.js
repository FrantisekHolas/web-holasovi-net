/*
  Dopis Ježíškovi: v motivech se saněmi (assets/js/motivy.js, dopis.sane) jdou saně v malbě
  otevřít klepnutím jako dopis. Odešle se přes Formspree; příjemce (jezisek@holasovi.net) je napevno
  v nastavení formuláře na Formspree, takže formulář nejde zneužít k posílání pošty jinam.
  Proti robotům chrání Cloudflare Turnstile (ověřuje ho Formspree tajným klíčem z nastavení
  formuláře), past na roboty (_gotcha) a omezení na doménu holasovi.net v nastavení Formspree.
  Služby třetích stran se načtou až po otevření dopisu; text se nikde nevkládá jako HTML.
*/
(function () {
  'use strict';

  var H = window.HOLASOVI || {};
  var nastaveni = (H.motivy || {}).dopis || {};
  var motiv = H.motiv;
  var platno = document.getElementById('platno');
  var ID = String(nastaveni.formspree || '');
  var KLIC = String(nastaveni.turnstile || '');
  var oblast = motiv && nastaveni.sane ? nastaveni.sane[motiv.id] : null;
  if (!platno || !oblast || !/^[A-Za-z0-9]+$/.test(ID) || !/^[\w-]+$/.test(KLIC) || typeof HTMLDialogElement !== 'function') return;

  // poslední den pro dopis (český čas), např. '24. 12.'
  var konec = /^\s*(\d{1,2})\s*\.\s*(\d{1,2})\s*\.?\s*$/.exec(String(nastaveni.do || ''));
  if (konec && H.kalendar && H.ted) {
    var dnes = H.kalendar.casVPraze(H.ted());
    if (dnes.mesic * 100 + dnes.den > +konec[2] * 100 + +konec[1]) return;
  }

  var MAX_JMENO = 60;
  var MAX_DOPIS = 5000;
  var UKAZAT_POCET = 0.8;  // od jaké části limitu se pod dopisem ukáže, kolik znaků zbývá
  var MAX_ZA_DEN = 5;      // dopisů z jednoho prohlížeče za den (proti nechtěnému opakování)
  var KLIC_LIMITU = 'holasovi-dopisy';

  // ---------- Saně v malbě ----------
  var sane = document.createElement('button');
  sane.type = 'button';
  sane.className = 'sane';
  sane.setAttribute('aria-haspopup', 'dialog');
  sane.setAttribute('aria-label', 'Napsat dopis Ježíškovi');
  sane.title = 'Napsat dopis Ježíškovi';
  [['ctverec', 'c'], ['vyska', 'v'], ['panorama', 'p']].forEach(function (f) {
    var a = oblast[f[0]];
    // jen malby tohoto motivu; náhradní malba ročního období saně nemá
    if (!a || motiv.zdroje[f[0]] !== motiv.id) { sane.style.setProperty('--sd-' + f[1], 'none'); return; }
    sane.style.setProperty('--sx-' + f[1], a[0] + '%');
    sane.style.setProperty('--sy-' + f[1], a[1] + '%');
    sane.style.setProperty('--sw-' + f[1], a[2] + '%');
    sane.style.setProperty('--sh-' + f[1], a[3] + '%');
  });
  platno.appendChild(sane);

  // ---------- Okno s dopisem (jen pevné texty, vstupy návštěvníka se do HTML nevkládají) ----------
  var okno = document.createElement('dialog');
  okno.className = 'karta dopis';
  okno.id = 'dopis';
  okno.setAttribute('aria-labelledby', 'dopis-nadpis');
  okno.innerHTML =
    '<div class="karta__obsah">' +
      '<button class="karta__zavrit" type="button" aria-label="Zavřít"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '<h2 id="dopis-nadpis">Dopis Ježíškovi</h2>' +
      '<form class="dopis__formular">' +
        '<label class="dopis__pole"><span>Jak se jmenuješ?</span>' +
          '<input name="jmeno" type="text" required maxlength="' + MAX_JMENO + '" autocomplete="given-name"></label>' +
        '<label class="dopis__pole"><span>Milý Ježíšku,</span>' +
          '<textarea name="dopis" required maxlength="' + MAX_DOPIS + '" rows="7" aria-describedby="dopis-pocet"></textarea></label>' +
        '<p class="dopis__pocet" id="dopis-pocet" aria-live="polite" hidden></p>' +
        '<label class="dopis__past" aria-hidden="true">Nevyplňovat<input name="_gotcha" type="text" tabindex="-1" autocomplete="off"></label>' +
        '<div class="dopis__robot"></div>' +
        '<p class="dopis__zprava" role="status" aria-live="polite"></p>' +
        '<button class="dopis__odeslat" type="submit">Poslat Ježíškovi</button>' +
        '<p class="dopis__pozn">Adresu ani telefon do dopisu nepiš, Ježíšek tě najde i tak.</p>' +
      '</form>' +
      // po odeslání: obálka odletí a na jejím místě se rozsvítí hvězda; další dopis = znovu klepnout na saně
      '<div class="dopis__hotovo" tabindex="-1" hidden>' +
        '<div class="dopis__let" aria-hidden="true">' +
          '<svg class="dopis__obalka" viewBox="0 0 64 64"><rect x="6" y="16" width="52" height="34" rx="4"/><path d="M8 19l24 18 24-18"/><path d="M32 6l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z"/></svg>' +
          '<svg class="dopis__hvezda" viewBox="0 0 64 64"><path d="M32 5L38.8 23.7L58.6 24.3L42.9 36.6L48.5 55.7L32 44.5L15.5 55.7L21.1 36.6L5.4 24.3L25.2 23.7z"/></svg>' +
        '</div>' +
        '<p class="dopis__dekujeme">Dopis je na cestě k Ježíškovi!</p>' +
        '<p class="dopis__prani">Přejeme Ti veselé Vánoce plné pohody a do nového roku hodně zdraví, štěstí a radosti.</p>' +
        '<p class="dopis__podpis">Holasovi</p>' +
      '</div>' +
    '</div>';
  document.body.appendChild(okno);

  var formular = okno.querySelector('form');
  var robot = okno.querySelector('.dopis__robot');
  var zprava = okno.querySelector('.dopis__zprava');
  var odeslat = okno.querySelector('.dopis__odeslat');
  var hotovo = okno.querySelector('.dopis__hotovo');
  var pole = formular.querySelector('textarea[name="dopis"]');
  var pocet = okno.querySelector('.dopis__pocet');
  var otevreno = 0;
  var odesila = false;
  var widget = null;

  function oznam(text, chyba) {
    zprava.textContent = text || '';
    zprava.classList.toggle('dopis__zprava--chyba', !!chyba);
  }

  function limit() {
    try {
      var z = JSON.parse(localStorage.getItem(KLIC_LIMITU) || '{}');
      var den = new Date().toDateString();
      return z.den === den ? z : { den: den, pocet: 0 };
    } catch (e) { return { den: '', pocet: 0 }; }
  }
  function zapocitej() {
    var z = limit();
    z.pocet++;
    try { localStorage.setItem(KLIC_LIMITU, JSON.stringify(z)); } catch (e) { /* bez úložiště nevadí */ }
  }

  // ---------- Délka dopisu: prohlížeč text nad limit potichu nevezme (při vložení odřízne konec),
  // proto se pod dopisem ukáže, kolik znaků zbývá, a když se něco nevešlo, řekne se to ----------
  var uriznuto = false;
  function znaky(n) {
    return n === 1 ? 'Zbývá 1 znak' : n >= 2 && n <= 4 ? 'Zbývají ' + n + ' znaky' : 'Zbývá ' + n + ' znaků';
  }
  function ukazPocet() {
    var zbyva = MAX_DOPIS - pole.value.length;
    var text = '';
    if (uriznuto) text = 'Celý text se do dopisu nevešel, konec chybí. Zbytek můžeš poslat v dalším dopisu.';
    else if (zbyva <= 0) text = 'Víc se do dopisu nevejde. Zbytek můžeš poslat v dalším dopisu.';
    else if (pole.value.length >= MAX_DOPIS * UKAZAT_POCET) text = znaky(zbyva);
    pocet.textContent = text;
    pocet.hidden = !text;
    pocet.classList.toggle('dopis__pocet--plno', uriznuto || zbyva <= 0);
  }
  pole.addEventListener('paste', function (e) {
    var schranka = e.clipboardData || window.clipboardData;
    var vlozeno = schranka ? String(schranka.getData('text') || '').replace(/\r\n?/g, '\n') : '';
    var volno = MAX_DOPIS - pole.value.length + (pole.selectionEnd - pole.selectionStart);
    uriznuto = volno > 0 && vlozeno.length > volno;   // je-li dopis už plný, hláška o tom tam je
  });
  pole.addEventListener('input', function () {
    ukazPocet();
    uriznuto = false;   // hláška o useknutém konci zůstane do dalšího psaní
  });

  // ---------- Cloudflare Turnstile: načte se až po prvním otevření ----------
  var turnstileStav = '';   // '' | 'nacita' | 'hotovo' | 'chyba'
  function vykresliRobota() {
    if (widget !== null || !window.turnstile) return;
    try {
      widget = window.turnstile.render(robot, {
        sitekey: KLIC,
        language: 'cs',
        theme: 'light',
        size: 'flexible',
        callback: function () { if (zprava.classList.contains('dopis__zprava--chyba')) oznam(''); },
        'expired-callback': function () { window.turnstile.reset(widget); },
        'error-callback': function () { oznam('Ověření, že nejsi robot, se nepodařilo. Zkus to prosím znovu.', true); }
      });
    } catch (e) {
      oznam('Ověření, že nejsi robot, se nepodařilo načíst. Zkus to prosím později.', true);
    }
  }
  function nactiTurnstile() {
    if (turnstileStav === 'hotovo') { vykresliRobota(); return; }
    if (turnstileStav === 'nacita') return;
    turnstileStav = 'nacita';
    window.holasoviTurnstile = function () { turnstileStav = 'hotovo'; vykresliRobota(); };
    var s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=holasoviTurnstile';
    s.async = true;
    s.onerror = function () {
      turnstileStav = '';
      oznam('Ověření, že nejsi robot, se nepodařilo načíst. Zkontroluj připojení k internetu.', true);
    };
    document.head.appendChild(s);
  }

  function ukazFormular() {
    hotovo.hidden = true;
    formular.hidden = false;
    oznam('');
  }

  function otevriDopis() {
    if (!odesila) ukazFormular();
    otevreno = Date.now();
    okno.showModal();
    nactiTurnstile();
  }
  H.dopis = { otevri: otevriDopis };
  // na Štědrý den saně otevřou Radar Ježíškových saní (assets/js/radar.js), dopis jde napsat z něj
  sane.addEventListener('click', function () {
    if (H.radar && H.radar.otevri) H.radar.otevri();
    else otevriDopis();
  });
  okno.querySelector('.karta__zavrit').addEventListener('click', function () { okno.close(); });
  okno.addEventListener('click', function (e) { if (e.target === okno) okno.close(); });

  function hotovoUkaz() {
    formular.reset();
    ukazPocet();
    formular.hidden = true;
    hotovo.hidden = false;
    hotovo.focus();   // čtečka obrazovky přečte přání
  }

  formular.addEventListener('submit', function (e) {
    e.preventDefault();
    if (odesila) return;
    var data = new FormData(formular);
    // robot vyplnil skryté pole: tvářit se, že je odesláno, a nic neposílat
    if (String(data.get('_gotcha') || '')) { hotovoUkaz(); return; }
    var jmeno = String(data.get('jmeno') || '').trim().slice(0, MAX_JMENO);
    var text = String(data.get('dopis') || '').trim().slice(0, MAX_DOPIS);
    if (!jmeno || !text) { oznam('Napiš prosím jméno i dopis.', true); return; }
    if (Date.now() - otevreno < 3000) { oznam('Ještě chvilku, Ježíšek dopis nestihne přečíst tak rychle.', true); return; }
    if (limit().pocet >= MAX_ZA_DEN) { oznam('Dnes už Ježíšek od tebe dostal dost dopisů. Další můžeš poslat zítra.', true); return; }
    if (!String(data.get('cf-turnstile-response') || '')) { oznam('Počkej prosím, až se ověří, že nejsi robot.', true); return; }
    data.set('jmeno', jmeno);
    data.set('dopis', text);
    data.set('_subject', 'Dopis Ježíškovi od ' + jmeno);

    odesila = true;
    odeslat.disabled = true;
    oznam('Posílám dopis…');
    fetch('https://formspree.io/f/' + ID, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
      .then(function (r) {
        if (r.ok) { zapocitej(); hotovoUkaz(); return; }
        oznam(r.status === 429 ? 'Ježíšek má teď moc pošty. Zkus to prosím za chvíli.'
                               : 'Dopis se nepodařilo odeslat. Zkus to prosím znovu.', true);
      })
      .catch(function () {
        oznam('Dopis se nepodařilo odeslat. Zkontroluj připojení k internetu a zkus to znovu.', true);
      })
      .then(function () {
        odesila = false;
        odeslat.disabled = false;
        // ověření platí jen pro jedno odeslání
        if (window.turnstile && widget !== null) { try { window.turnstile.reset(widget); } catch (e) { /* nevadí */ } }
      });
  });
})();
