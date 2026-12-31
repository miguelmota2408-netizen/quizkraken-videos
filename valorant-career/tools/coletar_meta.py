"""Gera js/meta.js: taxa de escolha de cada agente por mapa, das páginas de agentes do vlr.gg.
Uso: python3 -I tools/coletar_meta.py js/meta.js
Eventos recentes e de nível mais alto pesam mais."""
import re, sys, json, subprocess, collections
from concurrent.futures import ThreadPoolExecutor

# id do evento: peso (classificatórias do Kickoff 2027 e Champions 2026 são o meta mais novo)
EVENTS = {2766: 1.5, 2776: .35, 2976: .35, 2977: .35, 2978: .35, 3105: .5, 3166: 1, 3180: 1, 3236: 1, 3179: 1, 3183: 1, 3188: 1,
          3184: .5, 3185: .5, 3233: 1, 3177: .1, 3167: .15, 3207: .7, 3210: .15, 3211: .3, 3219: .6, 3265: 1}
# só para mapas fora da rotação atual (menos de 30 partidas acima)
OLD = dict.fromkeys([2682, 2683, 2684, 2685, 2760, 2860, 2863, 2864, 2775, 2765, 2283, 2282, 2281, 2347, 2379, 2380, 2359, 2274, 2275, 2276, 2277, 2498, 2499, 2500, 2501], 1)
NAMES = 'Jett Raze Neon Phoenix Reyna Yoru Iso Waylay Hush Omen Viper Brimstone Astra Clove Harbor Miks Sova Fade Breach Skye KAY/O Gekko Tejo Killjoy Cypher Sage Chamber Deadlock Vyse Veto'.split()
KEY = {n.lower().replace('/', ''): n for n in NAMES}
text = lambda s: re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', s)).strip()

def get(ev):
    for _ in range(3):
        h = subprocess.run(['curl', '-sL', '-m', '25', f'https://www.vlr.gg/event/agents/{ev}'], capture_output=True, text=True, errors='ignore').stdout
        if len(h) > 5000: return ev, h
    return ev, ''

def collect(events):
    maps = collections.defaultdict(lambda: dict(n=0, w=0, atk=0, use=collections.Counter()))
    with ThreadPoolExecutor(5) as ex:
        pages = list(ex.map(get, events))
    for ev, h in pages:
        title = re.search(r'<title>\s*(.*?)</title>', h, re.S)
        table = re.search(r'<table class="wf-table mod-pr-global">(.*?)</table>', h, re.S)
        if not table: print(ev, 'sem tabela', file=sys.stderr); continue
        rows = re.findall(r'<tr[^>]*>(.*?)</tr>', table[1], re.S)
        agents = re.findall(r'/agents/(\w+)\.png', rows[0])
        total = 0
        for row in rows[1:]:
            c = [text(x) for x in re.findall(r'<td[^>]*>(.*?)</td>', row, re.S)]
            name = re.sub(r'\W', '', c[0]).lower()[1:]  # a célula começa com a inicial do mapa num ícone
            if not name or not c[1].isdigit() or int(c[1]) == 0: continue
            n = int(c[1]); w = n * events[ev]; m = maps[name]; total += n
            m['n'] += n; m['w'] += w; m['atk'] += w * float(c[2].rstrip('%') or 50)
            for a, v in zip(agents, c[4:]):
                if v.endswith('%'): m['use'][KEY[a]] += w * float(v[:-1])
        print(ev, title[1].strip().split(':')[0], total, 'mapas', file=sys.stderr)
    for m in maps.values():
        m['use'] = {a: v / m['w'] for a, v in m['use'].items()}; m['atk'] /= m['w']
    return {k: m for k, m in maps.items() if k in MAPS}

MAPS = 'abyss ascent bind breeze corrode fracture haven icebox lotus pearl split summit sunset'.split()
now, old = collect(EVENTS), collect(OLD)
total = sum(m['w'] for m in now.values())
general = {a: sum(m['use'].get(a, 0) * m['w'] for m in now.values()) / total for a in NAMES}
out = {}
for k in MAPS:
    m = now.get(k)
    if not m or m['n'] < 30:  # mapa fora da rotação: o que se usava nele, puxado para o meta geral de hoje
        m = dict(old[k], old=1, use={a: .6 * old[k]['use'].get(a, 0) + .4 * general[a] for a in NAMES})
    out[k] = dict(n=m['n'], atk=round(m['atk'], 1), use={a: round(v) for a, v in sorted(m['use'].items(), key=lambda x: -x[1]) if v >= 1})
    if m.get('old'): out[k]['old'] = 1
    print(k, out[k]['n'], out[k]['atk'], out[k].get('old', ''), list(out[k]['use'].items())[:10], file=sys.stderr)
open(sys.argv[1], 'w', encoding='utf-8').write('/* GERADO por tools/coletar_meta.py: % de escolha por mapa no circuito (vlr.gg) */\nglobalThis.META=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
