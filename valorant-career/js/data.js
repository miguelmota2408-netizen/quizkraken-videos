/* Base de dados do jogo. Elencos conferidos no vlr.gg em 31/12/2026 (ver docs/PESQUISA.md).
 * Notas (OVR), idades, salários e orçamentos são ESTIMATIVAS do jogo, não dados oficiais. */
(function (G) {
  'use strict';

  const ROLES = { D: 'Duelista', C: 'Controlador', I: 'Iniciador', S: 'Sentinela', F: 'Flex' };

  const AGENTS = {
    D: ['Jett', 'Raze', 'Neon', 'Phoenix', 'Reyna', 'Yoru', 'Iso', 'Waylay', 'Hush'],
    C: ['Omen', 'Viper', 'Brimstone', 'Astra', 'Clove', 'Harbor', 'Miks'],
    I: ['Sova', 'Fade', 'Breach', 'Skye', 'KAY/O', 'Gekko', 'Tejo'],
    S: ['Killjoy', 'Cypher', 'Sage', 'Chamber', 'Deadlock', 'Vyse', 'Veto']
  };

  /* Mapas: esquemas próprios (não são os minimapas oficiais). Coordenadas 0..1000.
   * a = base atacante, d = base defensora. meta = agentes que ganham bônus no mapa. */
  const MAPS = [
    { id: 'abyss', name: 'Abyss', atk: 0.48, meta: ['Jett', 'Omen', 'Sova', 'Astra', 'Cypher'], tip: 'Bordas sem proteção: cuidado em duelos abertos.',
      nodes: { a: [500, 920], d: [500, 90], al: [180, 720], am: [470, 690], bl: [830, 700], A: [200, 270], B: [810, 290], mid: [500, 460], am2: [330, 470], bm: [690, 480], ca: [380, 170], cb: [640, 170] },
      edges: 'a-al a-am a-bl al-A al-am2 am-mid am-am2 bl-B bl-bm mid-am2 mid-bm am2-A bm-B mid-d A-ca ca-d B-cb cb-d' },
    { id: 'bind', name: 'Bind', atk: 0.49, meta: ['Raze', 'Viper', 'Brimstone', 'Skye', 'Cypher'], tip: 'Sem meio: rotações passam pela base ou pelos teleportes.',
      nodes: { a: [500, 900], d: [500, 100], al: [220, 760], bl: [780, 760], as: [120, 480], ah: [330, 520], bs: [880, 480], bh: [670, 520], A: [240, 250], B: [760, 260], ct: [500, 250] },
      edges: 'a-al a-bl al-as al-ah bl-bs bl-bh as-A ah-A bs-B bh-B A-ct B-ct ct-d A-d B-d ah~bl bh~al' },
    { id: 'corrode', name: 'Corrode', atk: 0.47, meta: ['Yoru', 'Omen', 'Sova', 'Fade', 'Vyse'], tip: 'Corredores longos; o meio decide as rotações.',
      nodes: { a: [500, 920], d: [500, 90], al: [200, 740], am: [500, 710], bl: [800, 740], A: [170, 300], B: [830, 300], mid: [500, 480], ma: [320, 390], mb: [680, 390], ct: [500, 240] },
      edges: 'a-al a-am a-bl al-A al-ma am-mid bl-B bl-mb mid-ma mid-mb ma-A mb-B mid-ct ct-d ct-A ct-B A-d B-d' },
    { id: 'haven', name: 'Haven', atk: 0.48, meta: ['Jett', 'Omen', 'Breach', 'Sova', 'Killjoy'], tip: 'Três sites: defesa espalhada, ataque escolhe a brecha.',
      nodes: { a: [500, 930], d: [500, 80], al: [150, 720], am: [500, 720], cl: [850, 720], A: [130, 270], B: [500, 330], C: [870, 270], gar: [690, 500], mw: [330, 500], lk: [300, 200], ck: [700, 200] },
      edges: 'a-al a-am a-cl al-A al-mw am-mw am-B am-gar cl-C cl-gar mw-A mw-B gar-B gar-C A-lk lk-d lk-B B-d C-ck ck-d ck-B' },
    { id: 'lotus', name: 'Lotus', atk: 0.48, meta: ['Raze', 'Viper', 'Omen', 'Fade', 'Killjoy'], tip: 'Três sites e portas giratórias: pressão dupla funciona.',
      nodes: { a: [500, 930], d: [500, 90], al: [170, 710], am: [480, 700], cl: [830, 720], A: [150, 320], B: [500, 370], C: [850, 320], x1: [320, 480], x2: [680, 480], ta: [300, 190], tc: [700, 190] },
      edges: 'a-al a-am a-cl al-A al-x1 am-x1 am-B am-x2 cl-C cl-x2 x1-A x1-B x2-B x2-C A-ta ta-d ta-B B-d C-tc tc-d tc-B' },
    { id: 'summit', name: 'Summit', atk: 0.50, meta: ['Neon', 'Clove', 'KAY/O', 'Tejo', 'Deadlock'], tip: 'Mapa novo: passagens verticais e entradas apertadas.',
      nodes: { a: [500, 910], d: [500, 90], al: [240, 780], bl: [760, 780], am: [500, 660], lo: [130, 540], A: [230, 300], B: [780, 300], mid: [500, 440], hi: [870, 540], ct: [500, 230] },
      edges: 'a-al a-bl a-am al-lo lo-A al-am am-mid bl-hi hi-B bl-am mid-A mid-B mid-ct ct-A ct-B ct-d A-d B-d' },
    { id: 'sunset', name: 'Sunset', atk: 0.49, meta: ['Neon', 'Omen', 'Gekko', 'Breach', 'Cypher'], tip: 'Controle de meio é quase obrigatório.',
      nodes: { a: [500, 920], d: [500, 90], al: [190, 750], am: [500, 730], bl: [810, 750], A: [190, 290], B: [810, 290], mid: [500, 500], lk: [350, 370], mk: [650, 370], ct: [500, 210] },
      edges: 'a-al a-am a-bl al-A al-mid am-mid bl-B bl-mid mid-lk mid-mk lk-A mk-B lk-ct mk-ct ct-d A-d B-d' }
  ];

  const WEAPONS = {
    classic: { name: 'Classic', cost: 0, power: 0.55 },
    ghost: { name: 'Ghost', cost: 500, power: 0.66 },
    sheriff: { name: 'Sheriff', cost: 800, power: 0.74 },
    spectre: { name: 'Spectre', cost: 1600, power: 0.84 },
    bulldog: { name: 'Bulldog', cost: 2050, power: 0.91 },
    vandal: { name: 'Vandal', cost: 2900, power: 1.10 },
    phantom: { name: 'Phantom', cost: 2900, power: 1.08 },
    op: { name: 'Operator', cost: 4700, power: 1.30 }
  };

  /* Formato: nick:função:OVR:idade[:i]  (i = capitão/IGL).
   * src: 'ok' elenco noticiado | 'parcial' incompleto ou fontes divergentes | 'fic' jogadores fictícios */
  const T = (id, name, tag, region, color, tier, src, roster, partner) =>
    ({ id, name, tag, region, color, tier, src, roster, partner: partner !== false && tier === 1 });

  const TEAMS = [
    // AMÉRICAS
    T('100t', '100 Thieves', '100T', 'AM', '#e1261c', 1, 'ok', 'Cryocells:D:86:23 Asuna:D:84:23 bang:C:85:25 vora:S:83:20:i Timotino:I:87:20'),
    T('g2', 'G2 Esports', 'G2', 'AM', '#f2f2f2', 1, 'ok', 'trent:I:85:21 leaf:D:86:23 kiNgg:C:84:25:i Sato:D:83:20 HYUNMIN:S:84:20'),
    T('kru', 'KRÜ Esports', 'KRÜ', 'AM', '#ff2a7a', 1, 'ok', 'Darker:C:85:21 Shyy:D:80:21 benG:I:79:22 raised:S:78:21 david:F:77:22:i'),
    T('lev', 'Leviatán', 'LEV', 'AM', '#5fd0ff', 1, 'ok', 'blowz:I:80:20 Neon:D:83:21 spike:S:81:21 erde:C:88:19:i lukxo:D:86:21'),
    T('loud', 'LOUD', 'LOUD', 'AM', '#3cff5a', 1, 'ok', 'tkzin:D:87:21 DaviH:I:86:20 cortezia:S:84:22 artzin:C:82:22:i basic:F:80:20'),
    T('mibr', 'MIBR', 'MIBR', 'AM', '#dcdcdc', 1, 'fic', 'vtr:D:80:19 caio:I:79:23:i nando:C:78:21 leozin:S:78:20 rafa:F:77:22'),
    T('nrg', 'NRG', 'NRG', 'AM', '#ff8a1f', 1, 'ok', 'Ethan:I:86:26:i mada:S:87:23 skuba:C:87:22 eeiu:I:84:23 zekken:D:89:21'),
    T('sen', 'Sentinels', 'SEN', 'AM', '#c8102e', 1, 'ok', 'johnqt:S:83:27:i OXY:D:87:20 brawk:I:89:23 canezerra:C:81:22 keiko:D:85:23 Zellsis:F:80:28'),
    T('shop', 'Shopify Rebellion Black', 'SRB', 'AM', '#95bf47', 2, 'ok', 'Smoke:C:76:22:i zander:D:77:23 Kyu:S:74:22 NiSMO:I:74:22 Boni:F:75:20'),
    T('2game', '2Game Esports', '2G', 'AM', '#ffd400', 2, 'ok', 'gobera:D:75:22 xenom:I:74:22 prozin:S:73:23:i Zanatsu:C:74:22 frz:F:76:24'),
    T('9z', '9z Globant', '9Z', 'AM', '#8a5cff', 2, 'ok', 'Siduzord:F:75:22:i Dantedeu5:D:74:21 Tacolilla:D:75:22 Melser:I:75:24 rubkkoide:C:72:22'),
    T('yfp', 'YFP', 'YFP', 'AM', '#4fe0c0', 2, 'ok', 'flyuh:D:77:20 Jerrwin:I:75:21:i moose:C:76:23 Notexxd:S:74:21 toozy:D:75:21'),
    // EMEA
    T('bbl', 'BBL Esports', 'BBL', 'EMEA', '#f7b500', 1, 'ok', 'Lar0k:D:83:21 Loita:I:81:22 Rosé:C:82:22 oroni:S:78:19 ComeBack:F:80:21:i'),
    T('fnc', 'Fnatic', 'FNC', 'EMEA', '#ff5900', 1, 'ok', 'kaajak:D:88:21 Cloud:I:83:21 valyn:C:85:25:i marteen:D:84:20 Minny:S:82:21'),
    T('fut', 'FUT Esports', 'FUT', 'EMEA', '#e8e8e8', 1, 'ok', 'aspas:D:93:23 Wo0t:F:86:20 yetujey:C:82:22:i batujnax:I:80:20 hezacoil:S:79:20'),
    T('m8', 'Gentle Mates', 'M8', 'EMEA', '#ff7ab6', 1, 'ok', 'Boaster:C:84:31:i Alfajer:S:90:21 Ruxic:I:80:20 kozzy:D:79:19 MAGNUM:I:81:22'),
    T('kc', 'Karmine Corp', 'KC', 'EMEA', '#2f7bff', 1, 'ok', 'SUYGETSU:S:85:25 N4RRATE:D:87:23 dos9:I:86:22 LewN:C:84:22 avez:D:84:20:i'),
    T('th', 'Team Heretics', 'TH', 'EMEA', '#d4a95a', 1, 'ok', 'benjyfishy:S:85:22 RieNs:I:83:20 hiro:D:80:20 chloric:C:81:23:i Jamelinho213:D:80:17'),
    T('tl', 'Team Liquid', 'TL', 'EMEA', '#3a63c8', 1, 'ok', 'nAts:S:88:24:i GSR:D:80:21 Kicks:I:80:22 Kachoww:D:81:19 kamo:C:84:22'),
    T('vit', 'Team Vitality', 'VIT', 'EMEA', '#ffe100', 1, 'ok', 'Sayonara:I:83:22 Chronicle:F:89:24 Jamppi:S:86:25:i PROFEK:C:85:19 jawgemo:D:87:24'),
    T('aur', 'Aurora Gaming', 'AUR', 'EMEA', '#32d9c8', 2, 'ok', 'Derke:D:89:23 Boo:C:84:25:i trexx:I:82:23 B1SK:S:81:25 chiwa:F:76:20'),
    T('navi', 'NAVI Junior', 'NAVI', 'EMEA', '#fff200', 2, 'ok', 'Javelin:F:73:20:i Kolosha:D:74:19 Darxcioo:I:72:19 avey:C:72:19 sizo:S:71:19'),
    T('ef', 'Eternal Fire', 'EF', 'EMEA', '#ff3b3b', 2, 'ok', 'sociablEE:D:82:23:i KROSTALY:S:78:23 Favian:I:74:21 echo:C:74:21 s0pp:I:78:23'),
    T('gs', 'Galatasaray', 'GS', 'EMEA', '#c8a02a', 2, 'ok', 'nekky:D:79:21:i WerlasS:C:75:23 Padisah:D:76:22 Zeask:I:74:21 Slaughter:S:73:22'),
    T('barca', 'Barça eSports', 'FCB', 'EMEA', '#a50044', 2, 'ok', 'Fit1nho:I:74:22:i Pa1ze:D:76:22 MONSTEERR:D:77:22 Proxh:C:73:22 purp0:S:74:22'),
    T('pcf', 'PCIFIC Esports', 'PCF', 'EMEA', '#00b3ff', 2, 'ok', 'VdekJeNN:F:73:22 Gloomy:C:73:22:i sh1ngo:D:74:21 sh0ut:S:72:22 BadreX:I:72:21'),
    T('sge', 'Eintracht Frankfurt', 'SGE', 'EMEA', '#e1000f', 2, 'ok', 'musashi:D:74:21 bipo:C:73:22:i foe:I:75:24 azury:S:74:22 Fizzy:F:74:21 Amcar:D:72:21'),
    T('mnd', 'Mandatory', 'MND', 'EMEA', '#b56bff', 2, 'ok', 'starxo:I:80:26:i runneR:D:79:23 MiniBoo:D:82:22 Veqaj:S:74:21 CyvOph:C:73:22 HyP:F:73:22'),
    T('mmm', 'Mix My Miks', 'MMM', 'EMEA', '#ff9f43', 2, 'ok', 'nysHAA:D:75:21:i ip0TT:C:74:22 Yuta:I:73:21 Neptunee:S:73:21 Tr0mA:D:75:21'),
    // PACÍFICO
    T('cr', 'Crazy Raccoon', 'CR', 'PAC', '#ff4d6d', 1, 'ok', 'Meiy:D:83:23:i SugarZ3ro:C:80:24 CLZ:I:79:22 Aace:S:78:21 Akame:D:81:20'),
    T('fs', 'FULL SENSE', 'FS', 'PAC', '#7ad0ff', 1, 'ok', 'Leviathan:D:80:20 Killua:I:78:22 JitBoyS:F:82:22 seph1roth:C:78:24:i Kr1stal:S:77:21 ara:F:76:21'),
    T('gam', 'GAM Esports', 'GAM', 'PAC', '#ffc400', 1, 'ok', 'crazyguy:D:80:22 Mihlog:I:76:22 gin:C:76:23:i K1LLERS:S:76:21 Suka:F:76:20'),
    T('geng', 'Gen.G', 'GEN', 'PAC', '#c9a227', 1, 'ok', 't3xture:D:90:24 Karon:C:87:23 MaKo:C:87:25:i Dambi:D:84:22 Ray:I:80:21'),
    T('prx', 'Paper Rex', 'PRX', 'PAC', '#c04bff', 1, 'ok', 'f0rsakeN:F:91:23 invy:I:84:21 something:D:90:23:i PatMen:C:85:23 primmie:D:83:19'),
    T('rrq', 'Rex Regum Qeon', 'RRQ', 'PAC', '#f7a600', 1, 'ok', 'Monyet:D:84:22 xffero:I:81:22:i Jemkin:D:85:23 autumn:C:81:22 xavi8k:S:80:21'),
    T('t1', 'T1', 'T1', 'PAC', '#e2012d', 1, 'ok', 'iZu:D:84:19 stax:C:83:26:i BuZz:D:87:23 TenZ:F:86:25 crashies:I:84:28'),
    T('zeta', 'ZETA DIVISION', 'ZETA', 'PAC', '#e8e8e8', 1, 'ok', 'Absol:I:80:22 SyouTa:C:79:24:i eKo:D:80:21 KEN:S:79:22 yatsuka:D:77:20'),
    T('ns', 'Nongshim RedForce', 'NS', 'PAC', '#ff2e2e', 2, 'ok', 'Rb:I:80:20:i Xross:S:78:21 UdoTan:C:76:21 Francis:D:85:22 Ivy:S:81:21 WoohyuN:D:75:20'),
    T('drx', 'Kiwoom DRX', 'DRX', 'PAC', '#4a6cff', 2, 'ok', 'yong:F:76:20 winter:D:75:20 Flicker:D:77:20 XoNs:C:77:20:i apeX:I:75:21 NGen:S:74:20'),
    T('vrl', 'VARREL', 'VRL', 'PAC', '#00e0a4', 2, 'ok', 'Raxcal:C:80:23:i XuNa:I:77:21 Ash:D:78:23 Foxy9:I:80:23 Jinboong:S:74:21'),
    T('qtd', 'QT DIG∞', 'QTD', 'PAC', '#ff9bd2', 2, 'ok', 'Kippei:S:76:22 Misaya:I:75:21:i yuran:C:74:21 Meteor:D:82:26 TenTen:F:77:22'),
    T('xip', 'Xipto Esports', 'XIP', 'PAC', '#9be000', 2, 'ok', 'canady:D:73:21:i doffy:D:74:21 aLerT:I:72:21 Surf:C:74:22 endoist:S:72:21'),
    T('shr', 'Sharper Esports', 'SHR', 'PAC', '#ffcf33', 2, 'ok', 'PTC:C:73:23:i Kadoom:I:72:21 Apinya:D:74:21 Laz:S:76:30 niffy:D:73:21'),
    T('rsx', 'Revenant XSpark', 'RSX', 'PAC', '#ff6a00', 2, 'ok', 'Venka:D:74:22:i Hoax:I:72:22 hellff:C:73:22 deecee:S:72:22 Lightningfast:D:73:21'),
    // CHINA
    T('ag', 'All Gamers', 'AG', 'CN', '#ff3d5a', 1, 'ok', 'Jinggg:D:88:24 Spring:D:81:21 K1ra:I:79:21 Shr1mp:C:79:21:i f4ngeer:S:81:22'),
    T('blg', 'Bilibili Gaming', 'BLG', 'CN', '#00a1d6', 1, 'ok', 'Smoggy:D:85:22 knight:S:83:22 nephh:I:81:22 whzy:D:84:21 alvin:C:79:22:i'),
    T('edg', 'EDward Gaming', 'EDG', 'CN', '#e8e8e8', 1, 'ok', 'iamgrq:C:80:21 Jieni7:D:80:20 Rossy:I:81:25:i stew:S:78:21 yosemite:D:77:20'),
    T('jdg', 'JD Gaming', 'JDG', 'CN', '#d7000f', 1, 'ok', 'jkuro:D:80:21 glacier:C:77:22 Yuicaw:I:79:22 zhe:S:77:21 BerLIN:D:78:22:i crownfisher:F:74:21'),
    T('te', 'Trace Esports', 'TE', 'CN', '#ff7b00', 1, 'ok', 'CHICHOO:S:87:22 nobody:I:85:24:i Nicc:C:79:21 Kai:D:80:21 LuoK1ng:D:80:21 FengF:I:76:21 deLb:C:75:22'),
    T('tyl', 'TYLOO', 'TYL', 'CN', '#e83030', 1, 'ok', 'SiuFatBB:D:81:22 splash:I:78:22 slowly:D:82:21 Sharks:C:78:23:i xihe:S:77:21'),
    T('wbg', 'Weibo Gaming', 'WBG', 'CN', '#ffb100', 1, 'ok', 'BABYBAY:D:79:25 Razziss:C:77:23:i Yoyo:I:79:21 Lysoar:D:81:22 Erv:S:78:22 Satoshi:D:76:22 heybay:C:75:23'),
    T('xlg', 'Xi Lai Gaming', 'XLG', 'CN', '#b0ff30', 1, 'parcial', 'ZmjjKK:D:92:22 d4v41:S:84:28 WsLeo:I:81:22 happywei:C:80:22 Zeus:F:79:22:i'),
    T('nova', 'Nova Esports', 'NOVA', 'CN', '#6f8cff', 2, 'ok', 'qiutiaN:D:76:21 cb:I:74:22:i Ezeir:S:74:21 GuanG:C:73:22 swagzor:D:75:24'),
    T('drg', 'Dragon Ranger Gaming', 'DRG', 'CN', '#ff5050', 2, 'ok', 'Flex1n:D:76:21 Life:D:75:21 AAAAY:I:73:22 SpiritZ1:C:74:21:i lucas:S:73:21'),
    T('aqg', 'Any Questions Gaming', 'AQG', 'CN', '#40d0d0', 2, 'ok', '5cm:D:72:22 juicy:I:71:21 koalanoob:C:71:21:i S1Mon:S:72:22 Scales:D:73:20'),
    T('ate', 'A Team', 'ATE', 'CN', '#cccccc', 2, 'ok', 'monk:D:74:21:i Folykiki:C:72:22 Layla:S:72:22 nizhaoTZH:D:76:21 neveR:I:73:21 Eren:F:70:20')
  ];

  /* Sem time nos elencos conferidos (a situação pode mudar). */
  const FREE_AGENTS = 'Reduxx:S:80:21 tex:D:82:22 Verno:I:79:21 Mazino:C:80:23 Efina:S:81:24 Munchkin:C:79:28:i DH:I:76:22';

  const REGIONS = { AM: 'Américas', EMEA: 'EMEA', PAC: 'Pacífico', CN: 'China' };

  G.DATA = { ROLES, AGENTS, MAPS, WEAPONS, TEAMS, FREE_AGENTS, REGIONS };
})(typeof window !== 'undefined' ? window : globalThis);
