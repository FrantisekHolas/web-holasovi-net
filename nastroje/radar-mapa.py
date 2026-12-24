#!/usr/bin/env python3
"""
Připraví mapu Brna (centrum, Kohoutovice, Černá Pole) a trasu saní pro Radar Ježíškových saní (assets/js/radar.js):
  assets/img/radar/brno.svg   noční mapa ulic, domů a parků (bez popisků)
  assets/js/radar-trasa.js    trasa saní po ulicích s časy (minuty od 18:00) a zastávkami

Data: © přispěvatelé OpenStreetMap, licence ODbL (https://www.openstreetmap.org/copyright).
Stáhnou se z API OpenStreetMap (malé výřezy VYREZY, API má limit 50 000 bodů na výřez), nebo se vezmou
ze složky zadané parametrem (soubory v01.osm, v02.osm, …):
  python3 nastroje/radar-mapa.py [složka] [cesta k my-homepage/data/mapa.js]
Druhý parametr připraví i tečkovou mapu světa assets/img/radar/svet.svg (pevnina Natural Earth, volné dílo).
"""
import heapq
import json
import math
import os
import sys
import urllib.request
import xml.etree.ElementTree as ET

KOREN = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# výřezy mapy (západ, jih, východ, sever); mimo ně je jen radarová mřížka
VYREZY = [
    (16.590, 49.186, 16.605, 49.194), (16.605, 49.186, 16.620, 49.194),     # centrum
    (16.590, 49.194, 16.605, 49.202), (16.605, 49.194, 16.620, 49.202),
    (16.526, 49.186, 16.542, 49.195), (16.542, 49.186, 16.558, 49.195),     # Kohoutovice – Pisárky
    (16.558, 49.186, 16.574, 49.195), (16.574, 49.186, 16.590, 49.195),
    (16.526, 49.195, 16.542, 49.204), (16.542, 49.195, 16.558, 49.204),
    (16.558, 49.195, 16.574, 49.204), (16.574, 49.195, 16.590, 49.204),
    (16.590, 49.202, 16.615, 49.208), (16.615, 49.202, 16.640, 49.208),     # Lužánky – Černá Pole
    (16.612, 49.208, 16.640, 49.222),
]
VYREZ = (min(v[0] for v in VYREZY), min(v[1] for v in VYREZY), max(v[2] for v in VYREZY), max(v[3] for v in VYREZY))
LON0, LAT_S = VYREZ[0], VYREZ[3]
KX = 111320 * math.cos(math.radians((VYREZ[1] + VYREZ[3]) / 2))
KY = 110574
SIRKA = round((VYREZ[2] - VYREZ[0]) * KX)
VYSKA = round((VYREZ[3] - VYREZ[1]) * KY)

# Zastávky v pořadí letu: (název, šířka, délka, minut na zastávce)
ZASTAVKY = [
    ('Voříškova',             49.1978, 16.5338, 3),
    ('Mendlovo náměstí',      49.1912, 16.5938, 2),
    ('Špilberk',              49.1946, 16.5996, 2.5),
    ('Petrov',                49.1910, 16.6074, 2.5),
    ('Zelný trh',             49.1923, 16.6086, 2),
    ('Hlavní nádraží',        49.1906, 16.6127, 2),
    ('náměstí Svobody',       49.1949, 16.6082, 3),
    ('Moravské náměstí',      49.1984, 16.6078, 2),
    ('Lužánky',               49.2011, 16.6089, 0),
    ('Břenkova',              49.2125, 16.6213, 3),
    ('Slezákova',             49.2175, 16.6322, 0),
]
KONEC_MIN = 60          # rozvoz 18:00–19:00
POSLEDNI_ZASTAVKA = 3   # na poslední zastávce zůstanou saně do 19:00 (minuty)

ULICE = {   # třída silnice: (tloušťka čáry v metrech, vrstva)
    'primary': (14, 'hlavni'), 'secondary': (12, 'hlavni'), 'tertiary': (11, 'hlavni'),
    'primary_link': (9, 'hlavni'), 'secondary_link': (9, 'hlavni'), 'tertiary_link': (9, 'hlavni'),
    'residential': (8, 'bezna'), 'unclassified': (8, 'bezna'), 'living_street': (7, 'bezna'),
    'pedestrian': (8, 'pesi'), 'service': (4, 'vedlejsi'),
    'footway': (2.5, 'cesta'), 'path': (2.5, 'cesta'), 'steps': (2.5, 'cesta'), 'cycleway': (2.5, 'cesta'),
}
LET_PRIRAZKA = {'service': 1.6, 'footway': 1.3, 'path': 1.3, 'steps': 1.8, 'cycleway': 1.3}


def stahni(slozka):
    os.makedirs(slozka, exist_ok=True)
    for i, (zapad, jih, vychod, sever) in enumerate(VYREZY, 1):
        cil = os.path.join(slozka, 'v%02d.osm' % i)
        if os.path.exists(cil):
            continue
        url = 'https://api.openstreetmap.org/api/0.6/map?bbox=%.3f,%.3f,%.3f,%.3f' % (zapad, jih, vychod, sever)
        pozadavek = urllib.request.Request(url, headers={'User-Agent': 'holasovi-radar-generator/1.0'})
        with urllib.request.urlopen(pozadavek, timeout=180) as r, open(cil, 'wb') as f:
            f.write(r.read())


def nacti(slozka):
    uzly, cesty, vztahy = {}, {}, {}
    for i in range(1, len(VYREZY) + 1):
        for _, e in ET.iterparse(os.path.join(slozka, 'v%02d.osm' % i)):
            if e.tag == 'node':
                uzly[e.get('id')] = (float(e.get('lat')), float(e.get('lon')))
            elif e.tag == 'way':
                cesty[e.get('id')] = ([n.get('ref') for n in e.findall('nd')], {t.get('k'): t.get('v') for t in e.findall('tag')})
            elif e.tag == 'relation':
                vztahy[e.get('id')] = ([(m.get('type'), m.get('ref'), m.get('role')) for m in e.findall('member')],
                                       {t.get('k'): t.get('v') for t in e.findall('tag')})
            if e.tag in ('node', 'way', 'relation'):
                e.clear()
    return uzly, cesty, vztahy


def xy(bod):
    lat, lon = bod
    return ((lon - LON0) * KX, (LAT_S - lat) * KY)


def zjednodus(body, tol):
    if len(body) < 3:
        return body
    a, b = body[0], body[-1]
    dx, dy = b[0] - a[0], b[1] - a[1]
    d = math.hypot(dx, dy) or 1e-9
    nej, idx = -1, 0
    for i in range(1, len(body) - 1):
        p = body[i]
        v = abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / d if (dx or dy) else math.hypot(p[0] - a[0], p[1] - a[1])
        if v > nej:
            nej, idx = v, i
    if nej <= tol:
        return [a, b]
    return zjednodus(body[:idx + 1], tol)[:-1] + zjednodus(body[idx:], tol)


def cesta_d(body, zavrit):
    out, posl = [], None
    for i, (x, y) in enumerate(body):
        bod = (round(x), round(y))
        if bod == posl:
            continue
        out.append(('M' if i == 0 else 'L') + '%d %d' % bod)
        posl = bod
    if len(out) < 2:
        return ''
    return ''.join(out) + ('Z' if zavrit else '')


def v_okne(body, okraj=60):
    return any(-okraj <= x <= SIRKA + okraj and -okraj <= y <= VYSKA + okraj for x, y in body)


def spoj_ringy(kusy):
    """Spojí úseky obvodu (seznamy uzlů) do uzavřených kruhů."""
    kusy = [list(k) for k in kusy if len(k) > 1]
    kruhy = []
    while kusy:
        kruh = kusy.pop(0)
        zmena = True
        while kruh[0] != kruh[-1] and zmena:
            zmena = False
            for i, k in enumerate(kusy):
                if k[0] == kruh[-1]:
                    kruh += k[1:]
                elif k[-1] == kruh[-1]:
                    kruh += k[::-1][1:]
                elif k[-1] == kruh[0]:
                    kruh = k + kruh[1:]
                elif k[0] == kruh[0]:
                    kruh = k[::-1] + kruh[1:]
                else:
                    continue
                kusy.pop(i)
                zmena = True
                break
        kruhy.append(kruh)
    return kruhy


def je_zelen(t):
    return (t.get('leisure') in ('park', 'garden') or t.get('landuse') in ('grass', 'forest', 'recreation_ground', 'cemetery')
            or t.get('natural') in ('wood', 'scrub', 'grassland'))


def je_namesti(t):
    return (t.get('place') == 'square' or t.get('area:highway') in ('pedestrian', 'footway')
            or (t.get('highway') == 'pedestrian' and t.get('area') == 'yes'))


def mapa(uzly, cesty, vztahy):
    vrstvy = {k: [] for k in ('zelen', 'voda', 'namesti', 'domy', 'koleje', 'cesta', 'vedlejsi', 'pesi', 'bezna', 'hlavni')}

    def plocha(ids, vrstva, tol):
        body = [xy(uzly[n]) for n in ids if n in uzly]
        if len(body) > 3 and v_okne(body):
            d = cesta_d(zjednodus(body, tol), True)
            if d:
                vrstvy[vrstva].append(d)

    for ids, t in cesty.values():
        zavrena = len(ids) > 3 and ids[0] == ids[-1]
        if zavrena and 'building' in t:
            plocha(ids, 'domy', 0.8)
        elif zavrena and je_zelen(t):
            plocha(ids, 'zelen', 1.5)
        elif zavrena and t.get('natural') == 'water':
            plocha(ids, 'voda', 1.5)
        elif zavrena and je_namesti(t):
            plocha(ids, 'namesti', 1)
        if t.get('highway') in ULICE and t.get('area') != 'yes':
            body = [xy(uzly[n]) for n in ids if n in uzly]
            if len(body) > 1 and v_okne(body):
                d = cesta_d(zjednodus(body, 0.8), False)
                if d:
                    vrstvy[ULICE[t['highway']][1]].append(d)
        if t.get('railway') in ('rail', 'tram') and t.get('service') not in ('yard', 'siding'):
            body = [xy(uzly[n]) for n in ids if n in uzly]
            if len(body) > 1 and v_okne(body):
                d = cesta_d(zjednodus(body, 0.8), False)
                if d:
                    vrstvy['koleje'].append(d)

    for clenove, t in vztahy.values():
        if t.get('type') != 'multipolygon':
            continue
        vrstva = 'domy' if 'building' in t else 'zelen' if je_zelen(t) else 'namesti' if je_namesti(t) else 'voda' if t.get('natural') == 'water' else None
        if not vrstva:
            continue
        for role in ('outer', 'inner'):
            kusy = [cesty[ref][0] for typ, ref, r in clenove if typ == 'way' and r == role and ref in cesty]
            for kruh in spoj_ringy(kusy):
                if kruh[0] == kruh[-1]:
                    plocha(kruh, vrstva if role == 'outer' else 'inner-' + vrstva, 1) if role == 'outer' else None
    styl = {
        'zelen':    'fill="#143326"',
        'voda':     'fill="#123a5a"',
        'namesti':  'fill="#1d2d40"',
        'domy':     'fill="#1b2738" stroke="#24344a" stroke-width="1"',
        'koleje':   'fill="none" stroke="#2c3e55" stroke-width="2" stroke-dasharray="6 5"',
        'cesta':    'fill="none" stroke="#22364c" stroke-width="2.5"',
        'vedlejsi': 'fill="none" stroke="#26405a" stroke-width="4"',
        'pesi':     'fill="none" stroke="#2f4c69" stroke-width="8"',
        'bezna':    'fill="none" stroke="#34587a" stroke-width="8"',
        'hlavni':   'fill="none" stroke="#44739c" stroke-width="12"',
    }
    casti = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d">' % (SIRKA, VYSKA, SIRKA, VYSKA),
             '<!-- Mapa: © přispěvatelé OpenStreetMap (ODbL), připravila nastroje/radar-mapa.py -->',
             '<rect width="%d" height="%d" fill="#08101b"/>' % (SIRKA, VYSKA)]
    mrizka = ''.join('M%d 0V%d' % (x, VYSKA) for x in range(0, SIRKA, 500)) + ''.join('M0 %dH%d' % (y, SIRKA) for y in range(0, VYSKA, 500))
    casti.append('<path fill="none" stroke="#13233a" stroke-width="3" d="%s"/>' % mrizka)
    plochy = ''
    for zapad, jih, vychod, sever in VYREZY:
        x0, y0 = xy((sever, zapad))
        x1, y1 = xy((jih, vychod))
        plochy += 'M%d %dH%dV%dH%dZ' % (round(x0), round(y0), round(x1), round(y1), round(x0))
    casti.append('<path fill="#0d1726" d="%s"/>' % plochy)
    for k in ('zelen', 'voda', 'namesti', 'domy', 'koleje', 'cesta', 'vedlejsi', 'pesi', 'bezna', 'hlavni'):
        if vrstvy[k]:
            extra = ' stroke-linecap="round" stroke-linejoin="round"' if 'none' in styl[k] else ''
            casti.append('<path %s%s d="%s"/>' % (styl[k], extra, ''.join(vrstvy[k])))
    casti.append('</svg>')
    return '\n'.join(casti)


def trasa(uzly, cesty):
    sousede, jmena = {}, {}
    for ids, t in cesty.values():
        h = t.get('highway')
        if h not in ULICE or t.get('area') == 'yes':
            continue
        k = LET_PRIRAZKA.get(h, 1.0)
        for a, b in zip(ids, ids[1:]):
            if a not in uzly or b not in uzly:
                continue
            pa, pb = xy(uzly[a]), xy(uzly[b])
            d = math.hypot(pa[0] - pb[0], pa[1] - pb[1])
            sousede.setdefault(a, []).append((b, d * k, d))
            sousede.setdefault(b, []).append((a, d * k, d))
            if t.get('name'):
                jmena[(a, b)] = jmena[(b, a)] = t['name']
    # jen největší souvislá síť ulic (samostatné chodníčky by trasu přerušily)
    zbyva, nejvetsi = set(sousede), set()
    while zbyva:
        start = zbyva.pop()
        slozka, fronta = {start}, [start]
        while fronta:
            for v, _, _ in sousede[fronta.pop()]:
                if v in zbyva:
                    zbyva.discard(v)
                    slozka.add(v)
                    fronta.append(v)
        if len(slozka) > len(nejvetsi):
            nejvetsi = slozka
    v_okne_uzly = [n for n in nejvetsi if 20 < xy(uzly[n])[0] < SIRKA - 20 and 20 < xy(uzly[n])[1] < VYSKA - 20]

    def nejblizsi(lat, lon):
        p = xy((lat, lon))
        return min(v_okne_uzly, key=lambda n: (xy(uzly[n])[0] - p[0]) ** 2 + (xy(uzly[n])[1] - p[1]) ** 2)

    def dijkstra(z, do):
        fronta, nej, odkud = [(0, z)], {z: 0}, {}
        while fronta:
            c, u = heapq.heappop(fronta)
            if u == do:
                break
            if c > nej[u]:
                continue
            for v, w, _ in sousede[u]:
                if c + w < nej.get(v, 1e18):
                    nej[v], odkud[v] = c + w, u
                    heapq.heappush(fronta, (c + w, v))
        cesta = [do]
        while cesta[-1] != z:
            cesta.append(odkud[cesta[-1]])
        return cesta[::-1]

    cile = [nejblizsi(lat, lon) for _, lat, lon, _ in ZASTAVKY]
    uzly_trasy = [cile[0]]
    useky = []  # (index zastávky na konci úseku)
    for i in range(1, len(cile)):
        kus = dijkstra(cile[i - 1], cile[i])
        uzly_trasy += kus[1:]
        useky.append(len(uzly_trasy) - 1)
    # délky
    body = [xy(uzly[n]) for n in uzly_trasy]
    delky = [0.0]
    for a, b in zip(body, body[1:]):
        delky.append(delky[-1] + math.hypot(a[0] - b[0], a[1] - b[1]))
    stani = sum(z[3] for z in ZASTAVKY) + POSLEDNI_ZASTAVKA
    letu = KONEC_MIN - stani
    rychlost = delky[-1] / letu       # m za minutu
    # body s časy: [x, y, minuta*10, index ulice]; na zastávce dvakrát (příchod, odchod)
    seznam_ulic = ['']
    vystup, zastavky_out = [], []
    cas = 0.0
    zastavka_v_bodu = {0: 0}
    for i, idx in enumerate(useky):
        zastavka_v_bodu[idx] = i + 1
    for i, n in enumerate(uzly_trasy):
        if i > 0:
            cas += (delky[i] - delky[i - 1]) / rychlost
        jm = jmena.get((uzly_trasy[i - 1], n), '') if i > 0 else ''
        if jm not in seznam_ulic:
            seznam_ulic.append(jm)
        x, y = body[i]
        vystup.append([round(x, 1), round(y, 1), round(cas * 10), seznam_ulic.index(jm)])
        if i in zastavka_v_bodu:
            z = ZASTAVKY[zastavka_v_bodu[i]]
            stani_zde = z[3] if zastavka_v_bodu[i] < len(ZASTAVKY) - 1 else POSLEDNI_ZASTAVKA
            zastavky_out.append({'nazev': z[0], 'x': round(x), 'y': round(y), 'od': round(cas * 10), 'do': round((cas + stani_zde) * 10)})
            if stani_zde:
                cas += stani_zde
                vystup.append([round(x, 1), round(y, 1), round(cas * 10), seznam_ulic.index(jm)])
    # zjednodušit body mezi zastávkami (zachovat časy na zlomech)
    hotovo = [vystup[0]]
    for i in range(1, len(vystup) - 1):
        a, b, c = hotovo[-1], vystup[i], vystup[i + 1]
        stejne = b[3] == c[3] and b[0:2] != c[0:2] and a[0:2] != b[0:2]
        if stejne:
            # bod leží skoro na přímce mezi sousedy?
            dx, dy = c[0] - a[0], c[1] - a[1]
            d = math.hypot(dx, dy) or 1e-9
            odchylka = abs(dy * b[0] - dx * b[1] + c[0] * a[1] - c[1] * a[0]) / d
            if odchylka < 0.7:
                continue
        hotovo.append(b)
    hotovo.append(vystup[-1])
    return {
        'sirka': SIRKA, 'vyska': VYSKA,
        'delka': round(delky[-1]), 'rychlost': round(rychlost * 60 / 1000, 1),
        'ulice': seznam_ulic,
        'body': [[round(b[0]), round(b[1]), b[2], b[3]] for b in hotovo],
        'zastavky': zastavky_out,
    }


def main():
    slozka = sys.argv[1] if len(sys.argv) > 1 else os.path.join(KOREN, '.osm-cache')
    stahni(slozka)
    uzly, cesty, vztahy = nacti(slozka)
    os.makedirs(os.path.join(KOREN, 'assets/img/radar'), exist_ok=True)
    svg = mapa(uzly, cesty, vztahy)
    with open(os.path.join(KOREN, 'assets/img/radar/brno.svg'), 'w', encoding='utf-8') as f:
        f.write(svg)
    t = trasa(uzly, cesty)
    with open(os.path.join(KOREN, 'assets/js/radar-trasa.js'), 'w', encoding='utf-8') as f:
        f.write('/* Trasa saní pro Radar Ježíškových saní: připravila nastroje/radar-mapa.py, ručně neupravovat.\n'
                '   Body [x, y, minuta od 18:00 × 10, index ulice] v metrech mapy assets/img/radar/brno.svg.\n'
                '   Data: © přispěvatelé OpenStreetMap (ODbL). */\n')
        f.write('window.HOLASOVI = window.HOLASOVI || {};\nwindow.HOLASOVI.radarTrasa = ')
        f.write(json.dumps(t, ensure_ascii=False, separators=(',', ':')))
        f.write(';\n')
    print('mapa %d × %d m, %d kB; trasa %d m, %s km/h, %d bodů, %d zastávek'
          % (SIRKA, VYSKA, len(svg.encode()) // 1024, t['delka'], t['rychlost'], len(t['body']), len(t['zastavky'])))


if __name__ == '__main__':
    main()


def svet(mapa_js, cil):
    """Tečková mapa světa pro radar z tečkové mapy pevniny my-homepage (data/mapa.js, Natural Earth, volné dílo).
    Souřadnice: x = (délka + 180) × 10, y = (90 − šířka) × 10."""
    s = open(mapa_js, encoding='utf-8').read()
    g = json.loads(s[s.index('{'):s.rindex('}') + 1])
    krok, horni = g['step'], g['top']
    tecky = []
    for j, radek in enumerate(g['rle']):
        i = 0
        for k in range(0, len(radek), 2):
            v, n = radek[k], radek[k + 1]
            if v:
                for m in range(n):
                    x = (i + m + 0.5) * krok * 10
                    y = (90 - (horni - (j + 0.5) * krok)) * 10
                    tecky.append('M%g %gh0' % (round(x, 1), round(y, 1)))
            i += n
    w, h = 3600, 1470
    mrizka = ''.join('M%d 0V%d' % (x, h) for x in range(0, w + 1, 300)) + ''.join('M0 %dH%d' % (y, w) for y in range(0, h + 1, 300))
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d">\n' % (w, h, w, h) +
           '<!-- Pevnina: Natural Earth (volné dílo) přes my-homepage/data/mapa.js, připravila nastroje/radar-mapa.py -->\n'
           '<rect width="%d" height="%d" fill="#0b1422"/>\n' % (w, h) +
           '<path fill="none" stroke="#14253b" stroke-width="2" d="%s"/>\n' % mrizka +
           '<path fill="none" stroke="#1d3350" stroke-width="3" d="M0 900H%d"/>\n' % w +
           '<path fill="none" stroke="#3a5f86" stroke-width="10" stroke-linecap="round" d="%s"/>\n' % ''.join(tecky) +
           '</svg>\n')
    with open(cil, 'w', encoding='utf-8') as f:
        f.write(svg)
    print('svět %d teček, %d kB' % (len(tecky), len(svg.encode()) // 1024))


if len(sys.argv) > 2 and __name__ == '__main__':
    svet(sys.argv[2], os.path.join(KOREN, 'assets/img/radar/svet.svg'))
