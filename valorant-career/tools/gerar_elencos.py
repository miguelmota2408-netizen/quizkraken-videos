"""Gera js/elencos.js a partir das estatísticas de 2026 coletadas do vlr.gg.
stats.json: eventos principais; stats2.json e times2.json: Challengers (tier 2).
Uso: python3 -I tools/gerar_elencos.py stats.json js/elencos.js stats2.json times2.json tools/nascimentos.txt"""
import sys, json, re, collections, zlib, colorsys

data = json.load(open(sys.argv[1], encoding='utf-8'))
rows = data['rows']

# tag do vlr: (id, nome, sigla, região, cor)
T1 = {
 'AM': '100T|100t|100 Thieves|#e1261c C9|c9|Cloud9|#27a9e1 EG|eg|Evil Geniuses|#4f6bff ENVY|envy|ENVY|#2de0b0 FUR|fur|FURIA|#e8e8e8 G2|g2|G2 Esports|#f2f2f2 KRÜ|kru|KRÜ Esports|#ff2a7a LEV|lev|Leviatán|#5fd0ff LOUD|loud|LOUD|#3cff5a MIBR|mibr|MIBR|#dcdcdc NRG|nrg|NRG|#ff8a1f SEN|sen|Sentinels|#c8102e',
 'EMEA': 'BBL|bbl|BBL Esports|#f7b500 EF|ef|Eternal Fire|#ff3b3b FNC|fnc|Fnatic|#ff5900 FUT|fut|FUT Esports|#e8e8e8 GX|gx|GIANTX|#7b5cff KC|kc|Karmine Corp|#2f7bff M8|m8|Gentle Mates|#ff7ab6 NAVI|navi|NAVI|#fff200 PCF|pcf|PCIFIC Esports|#00b3ff TH|th|Team Heretics|#d4a95a TL|tl|Team Liquid|#3a63c8 VIT|vit|Team Vitality|#ffe100',
 'PAC': 'DFM|dfm|DetonatioN FocusMe|#4aa8ff FS|fs|FULL SENSE|#7ad0ff GE|ge|Global Esports|#ff5a36 GEN|geng|Gen.G|#c9a227 KRX|drx|Kiwoom DRX|#4a6cff NS|ns|Nongshim RedForce|#ff2e2e PRX|prx|Paper Rex|#c04bff RRQ|rrq|Rex Regum Qeon|#f7a600 T1|t1|T1|#e2012d TS|ts|Team Secret|#e8e8e8 VL|vrl|VARREL|#00e0a4 ZETA|zeta|ZETA DIVISION|#e8e8e8',
 'CN': 'AG|ag|All Gamers|#ff3d5a BLG|blg|Bilibili Gaming|#00a1d6 DRG|drg|Dragon Ranger Gaming|#ff5050 EDG|edg|EDward Gaming|#e8e8e8 FPX|fpx|FunPlus Phoenix|#ff4a3d JDG|jdg|JD Gaming|#d7000f NOVA|nova|Nova Esports|#6f8cff TE|te|Trace Esports|#ff7b00 TEC|tec|Titan Esports Club|#b0b0ff TYL|tyl|TYLOO|#e83030 WOL|wol|Wolves Esports|#f0b000 XLG|xlg|Xi Lai Gaming|#b0ff30'}
T2 = {
 'AM': '2G|2game|2Game Esports|#ffd400 M80|m80|M80|#8affc1 BST|bst|BESTIA|#ff6a6a FX|fx|Fluxo W7M|#a06bff',
 'EMEA': 'SGE|sge|Eintracht Frankfurt|#e1000f EP|ep|Enterprise Esports|#4fd0ff FF|ff|Fire Flux Esports|#ff8c2a JL|jl|Joblife|#d9d9d9',
 'PAC': 'QTD|qtd|QT DIG∞|#ff9bd2 XIP|xip|Xipto Esports|#9be000 SP|shr|Sharper Esports|#ffcf33 ONG|ong|ONSIDE Gaming|#59e0ff',
 'CN': 'AT|ate|A Team|#cccccc KBG|kbg|KeepBest Gaming|#80ffb0'}

def parse_teams(table, tier):
    out = []
    for reg, s in table.items():
        for tag, tid, name, color in re.findall(r'([^ |]+)\|([^ |]+)\|([^|]+)\|(#\w+)', s):
            out.append(dict(tag=tag, id=tid, name=name, region=reg, color=color, tier=tier))
    return out

ROLE = {}
for r, names in dict(D='jett raze neon phoenix reyna yoru iso waylay', C='omen viper brimstone astra clove harbor miks',
                     I='sova breach skye kayo fade gekko tejo', S='sage cypher killjoy chamber deadlock vyse veto').items():
    for n in names.split():
        ROLE[n] = r
NAME = {'kayo': 'KAY/O'}

# idade em 31/12/2026 a partir da data de nascimento; sem data, média do time (regra do projeto)
BORN = {}
for line in open(sys.argv[5], encoding='utf-8'):
    if line.strip() and line[0] != '#':
        nick, dob = line.strip().rsplit(' ', 1)
        BORN[nick] = 2026 - int(dob[:4])
IGL = set('Ethan valyn Boaster erde johnqt nAts Jamppi kiNgg Less Zellsis f0rsakeN MaKo Munchkin nobody starxo ANGE1 vora Avez xavi8k Francis SiuFatBB K1ra WsLeo'.split())

teams = parse_teams(T1, 1) + parse_teams(T2, 2)
players = collections.defaultdict(list)
for r in rows:
    if r['rnd']:
        players[r['pid']].append(r)

def wavg(rs, key, default):
    v = [(r[key], r['rnd']) for r in rs if r.get(key) is not None]
    return sum(a * b for a, b in v) / sum(b for _, b in v) if v else default

def build(pid, tier2=False):
    rs = players[pid]
    last = max(rs, key=lambda r: (r['ord'], r['rnd'] or 0))
    rounds = sum(r['rnd'] for r in rs)
    # rating ponderado, com bônus por adversário internacional e encolhido para a média em amostras pequenas
    rating = sum(((r['rating'] or 1.0) + (0.04 if r['reg'] == 'INT' else 0)) * r['rnd'] for r in rs) / rounds
    shrunk = (rating * rounds + 0.95 * 200) / (rounds + 200)
    evs = {r['ev'] for r in rs}
    success = (2 if 2766 in evs else 0) + (1 if evs & {2760, 2765} else 0)
    home = next((r['reg'] for r in rs if r['reg'] != 'INT'), 'INT')
    ovr = 79 + (shrunk - 1.0) * 55 + success - (1 if home == 'CN' else 0) + min(1.5, rounds / 900)
    if tier2:  # o nível das ligas é menor: mesma estatística vale menos nota
        ovr = 73.5 + (shrunk - 1.0) * 42
        ovr = max(60, min(81, ovr))
    ovr = max(62 if not tier2 else 60, min(95, round(ovr)))
    use = collections.Counter()
    for r in rs:
        for a, pct in r['agents']:
            use[a] += r['rnd'] * (pct or 100 / len(r['agents'])) / 100
    byrole = collections.Counter()
    for a, n in use.items():
        byrole[ROLE.get(a, 'I')] += n
    role, n = byrole.most_common(1)[0]
    if n / sum(byrole.values()) < 0.55:
        role = 'F'
    acs, adr = wavg(rs, 'acs', 195), wavg(rs, 'adr', 130)
    kast, apr = wavg(rs, 'kast', 71), wavg(rs, 'apr', 0.27)
    fdpr, clp = wavg(rs, 'fdpr', 10), wavg(rs, 'clp', 14)
    lim = lambda x: max(-7, min(7, x))
    d = [lim((acs - 198) / 7 + (adr - 130) / 10), lim((apr - 0.27) * 35 + (kast - 71) * 0.3),
         lim((kast - 71) * 0.6 - (fdpr - 10) * 0.35), lim((clp - 14) * 0.4)]
    off = sum(w * x for w, x in zip((0.38, 0.22, 0.22, 0.18), d))
    attrs = [max(45, min(99, round(ovr + x - off))) for x in d]
    nick = last['nick']
    return dict(n=nick, r=role, o=ovr, a=BORN.get(nick), i=1 if nick in IGL else 0, f=last['flag'],
                p=[NAME.get(a, a.capitalize()) for a, _ in use.most_common(3)], s=attrs,
                st=[round(rating, 2), round(acs), round(rounds)]), last

built = {pid: build(pid) for pid in players}
used = set()
out = []
for t in teams:
    mine = [pid for pid, (_, last) in built.items() if last['tag'] == t['tag']]
    if not mine:
        print('sem jogadores:', t['tag'], file=sys.stderr); continue
    final = max(built[p][1]['ord'] for p in mine)
    rnd_last = lambda p: (built[p][1]['ord'] == final, built[p][1]['ord'], built[p][1]['rnd'])
    mine.sort(key=rnd_last, reverse=True)
    if len(mine) < 5:
        print('incompleto:', t['tag'], len(mine), file=sys.stderr)
    squad = mine[:5] + [p for p in mine[5:] if built[p][1]['ord'] >= 4][:2]
    used.update(squad)
    ros = [built[p][0] for p in squad]
    five = ros[:5]
    if not any(p['i'] for p in five) and five:
        max(five, key=lambda p: p['s'][2] + (8 if p['r'] in 'CIF' else 0))['i'] = 1
    seen = False
    for p in five:  # só um capitão
        p['i'], seen = (p['i'] and not seen), seen or bool(p['i'])
    out.append(dict(id=t['id'], name=t['name'], tag=t['tag'] if len(t['tag']) <= 5 else t['tag'][:4],
                    region=t['region'], color=t['color'], tier=t['tier'], roster=ros))

# ---------- tier 2: ligas Challengers de 2026 ----------
first = set(players)
extra = json.load(open(sys.argv[3], encoding='utf-8'))['rows']
LEAGUE = {'2G': 'BR', 'FX': 'BR', 'M80': 'NA', 'BST': 'LATAM', 'SGE': 'DACH', 'EP': 'NE', 'FF': 'TR', 'JL': 'FR',
          'C9': 'NA', 'EG': 'NA', 'ENVY': 'NA', 'FUR': 'BR', 'EF': 'TR', 'PCF': 'TR', 'GX': 'ES', 'NAVI': 'NE', 'DFM': 'JP', 'VL': 'JP',
          'GE': 'SA', 'KRX': 'KR', 'NS': 'KR', 'TS': 'SEA', 'QTD': 'JP', 'XIP': 'SEA', 'SP': 'SEA', 'ONG': 'KR', 'AT': 'CN', 'KBG': 'CN'}
for t in out:
    t['lg'] = LEAGUE.get(t['tag'], 'CN' if t['region'] == 'CN' else None)
for r in extra:
    if r['rnd'] and r['pid'] not in first:
        players[r['pid']].append(r)
ids = {t['id'] for t in out}
per_league = collections.Counter()
for t in json.load(open(sys.argv[4], encoding='utf-8')):
    if per_league[t['lg']] >= 9:
        continue
    mine = [p for p in players if p not in first and any(r['tag'] == t['tag'] and r['reg'] == t['reg'] for r in players[p])]
    mine = [p for p in mine if max(players[p], key=lambda r: (r['ord'], r['rnd']))['tag'] == t['tag']]
    mine.sort(key=lambda p: -sum(r['rnd'] for r in players[p]))
    if len(mine) < 5:
        print('tier 2 incompleto:', t['name'], len(mine), file=sys.stderr); continue
    per_league[t['lg']] += 1
    ros = [build(p, True)[0] for p in mine[:5]]
    max(ros, key=lambda p: p['s'][2] + (8 if p['r'] in 'CIF' else 0))['i'] = 1
    tid = re.sub(r'\W', '', t['tag'].lower())
    while tid in ids: tid += '2'
    ids.add(tid)
    h = zlib.crc32(t['name'].encode()) % 360
    color = '#%02x%02x%02x' % tuple(round(c * 255) for c in colorsys.hls_to_rgb(h / 360, 0.66, 0.75))
    out.append(dict(id=tid, name=t['name'], tag=t['tag'][:5], region=t['reg'], color=color, tier=2, lg=t['lg'], roster=ros))

avg = lambda v: round(sum(v) / len(v)) if v else None
for t in out:  # o wezzy com data conhecida é o do Beşiktaş, não o do T1 Academy
    for p in t['roster']:
        if p['n'] == 'wezzy' and t['region'] != 'EMEA':
            p['a'] = None
for t in out:
    team = avg([p['a'] for p in t['roster'] if p['a']])
    for p in t['roster']:  # time sem nenhuma data conhecida: estimativa entre 18 e 23
        p['e'] = 0 if p['a'] else 1
        p['a'] = p['a'] or team or 18 + zlib.crc32(p['n'].encode()) % 6
free = sorted((built[p][0] for p in built if p not in used and built[p][0]['st'][2] >= 120), key=lambda p: -p['o'])
allages = [p['a'] for t in out for p in t['roster'] if not p['e']]
for p in free:
    p['i'] = 0
    p['e'] = 0 if p['a'] else 1
    p['a'] = p['a'] or avg(allages) or 22
js = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
with open(sys.argv[2], 'w', encoding='utf-8') as f:
    f.write('/* GERADO por tools/gerar_elencos.py — temporada 2026, dados do vlr.gg. Notas e idades são estimativas. */\n')
    f.write('globalThis.ELENCOS={teams:[\n' + ',\n'.join(js(t) for t in out) + '\n],\nfree:[\n' + ',\n'.join(js(p) for p in free) + '\n]};\n')
print(len(out), 'times,', sum(len(t['roster']) for t in out), 'em times,', len(free), 'livres', '| idades conhecidas:', len(allages), file=sys.stderr)
