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

  /* Mapas: posições lidas dos minimapas do jogo, em coordenadas 0..1000.
   * a = base atacante, d = base defensora. O uso de cada agente por mapa vem de js/meta.js. */
  const MAPS = [
    { id: 'abyss', name: 'Abyss', tip: 'Bordas sem proteção: cuidado em duelos abertos.', real: true,
      nodes: { a: [533, 892], d: [542, 80], A: [902, 417], B: [108, 392], bl: [208, 767], bm: [92, 642], al: [783, 833], am: [837, 667], mid: [475, 650], mt: [458, 417], lk: [267, 457], mk: [727, 477], cb: [252, 282], ca: [782, 272] },
      edges: 'a-bl bl-bm bm-B a-al al-am am-A a-mid mid-mt mid-lk lk-B mid-mk mk-A mt-d d-cb cb-B d-ca ca-A mt-lk mt-mk' },
    { id: 'ascent', name: 'Ascent', tip: 'Mapa aberto no meio: quem domina o centro escolhe o site.', real: true,
      nodes: { a: [467, 902], d: [558, 103], A: [833, 317], B: [187, 275], al: [742, 650], ah: [842, 482], bl: [292, 558], bh: [358, 413], am: [517, 732], mid: [517, 517], lk: [672, 452], mk: [542, 317], ct: [757, 207], cm: [367, 175] },
      edges: 'a-al a-bl a-am al-ah ah-A bl-bh bh-B am-mid mid-lk lk-A mid-mk mk-B mk-d lk-ct ct-d ct-A cm-d cm-B' },
    { id: 'bind', name: 'Bind', tip: 'Sem meio: rotações passam pela base ou pelos teleportes.', real: true,
      nodes: { a: [583, 892], d: [552, 92], A: [725, 325], B: [272, 292], al: [717, 650], as: [617, 522], ah: [802, 562], bl: [233, 625], bs: [192, 475], bh: [322, 442], cb: [317, 202], ca: [732, 207], sh: [633, 387] },
      edges: 'a-al a-bl al-as al-ah as-sh sh-A ah-A bl-bs bl-bh bs-B bh-B B-cb cb-d A-ca ca-d sh~bl bs~al' },
    { id: 'breeze', name: 'Breeze', tip: 'Espaços enormes: duelos de longa distância.', real: true,
      nodes: { a: [358, 875], d: [558, 100], A: [867, 458], B: [175, 300], bl: [183, 650], bm: [158, 500], mb: [457, 712], mid: [452, 552], mt: [433, 367], mk: [650, 475], al: [700, 783], am: [833, 650], cb: [367, 133], ca: [737, 252] },
      edges: 'a-bl bl-bm bm-B a-mb mb-mid mid-mt mid-mk mk-A a-al al-am am-A mb-al mt-B mt-d d-cb cb-B d-ca ca-A' },
    { id: 'corrode', name: 'Corrode', tip: 'Corredores longos; o meio decide as rotações.', real: true,
      nodes: { a: [500, 933], d: [500, 92], A: [805, 400], B: [233, 400], bl: [350, 700], bm: [292, 542], al: [650, 717], am: [782, 597], m1: [500, 708], mid: [500, 433], lb: [375, 383], la: [652, 442], mt: [500, 317], cb: [242, 192], ca: [750, 192] },
      edges: 'a-bl bl-bm bm-B a-al al-am am-A a-m1 bl-m1 al-m1 m1-mid mid-lb lb-B mid-la la-A mid-mt mt-d d-cb cb-B d-ca ca-A' },
    { id: 'fracture', name: 'Fracture', tip: 'O ataque entra pelos dois lados e a defesa fica no meio.', real: true,
      nodes: { a: [517, 883], a2: [500, 133], d: [533, 442], A: [867, 500], B: [100, 542], al: [792, 737], am: [825, 642], bl: [233, 783], bm: [142, 652], tr: [707, 267], tl: [333, 300], ra: [708, 550], rb: [258, 508] },
      edges: 'a-al al-am am-A a-bl bl-bm bm-B a^a2 a2-tr tr-A a2-tl tl-B d-ra ra-A d-rb rb-B' },
    { id: 'haven', name: 'Haven', tip: 'Três sites: defesa espalhada, ataque escolhe a brecha.', real: true,
      nodes: { a: [500, 900], d: [603, 117], A: [842, 375], B: [502, 452], C: [150, 358], cl: [192, 717], cm: [162, 552], al: [752, 622], am: [867, 532], mid: [500, 617], gar: [375, 642], win: [617, 533], lk: [725, 475], cc: [292, 292], cb: [377, 382], ab: [617, 400], ca: [800, 233] },
      edges: 'a-cl cl-cm cm-C a-al al-am am-A a-mid mid-B a-gar gar-C gar-mid mid-win win-lk lk-A d-cc cc-C d-ca ca-A d-ab ab-B cc-cb cb-B cb-C ab-A' },
    { id: 'icebox', name: 'Icebox', tip: 'Muita verticalidade e entradas longas até o plant.', real: true,
      nodes: { a: [575, 900], d: [550, 125], A: [792, 283], B: [208, 392], bl: [483, 733], bm: [183, 550], al: [783, 717], am: [817, 500], mid: [575, 633], mt: [550, 400], cb: [252, 237], ca: [600, 267] },
      edges: 'a-bl bl-bm bm-B a-al al-am am-A a-mid mid-mt mt-cb cb-B mt-ca ca-A d-cb d-ca' },
    { id: 'lotus', name: 'Lotus', tip: 'Três sites e portas giratórias: pressão dupla funciona.', real: true,
      nodes: { a: [517, 850], d: [625, 167], A: [862, 322], B: [483, 433], C: [108, 467], cl: [267, 650], cm: [133, 550], al: [697, 717], am: [783, 550], mid: [517, 617], x1: [358, 550], x2: [677, 462], tc: [247, 332], ta: [787, 242], db: [575, 317] },
      edges: 'a-cl cl-cm cm-C a-mid mid-B a-al al-am am-A cl-x1 x1-B x1-C mid-x1 mid-x2 x2-B x2-A d-tc tc-C d-ta ta-A d-db db-B db-A tc-B' },
    { id: 'pearl', name: 'Pearl', tip: 'Sem mecânicas especiais: meio e lanes longas.', real: true,
      nodes: { a: [483, 892], d: [558, 133], A: [850, 325], B: [175, 400], bl: [133, 733], bm: [100, 533], al: [733, 700], am: [847, 497], mid: [412, 702], mc: [567, 600], mt: [497, 387], lk: [677, 502], bk: [302, 522], ca: [732, 212], cb: [287, 302] },
      edges: 'a-bl bl-bm bm-B a-al al-am am-A a-mid mid-mc mc-mt mt-d mc-lk lk-A mc-bk bk-B d-ca ca-A d-cb cb-B' },
    { id: 'split', name: 'Split', tip: 'Corredores apertados favorecem a defesa.', real: true,
      nodes: { a: [475, 883], d: [475, 117], A: [875, 333], B: [192, 325], bl: [250, 750], bm: [133, 550], al: [800, 700], am: [850, 525], mid: [475, 625], vent: [458, 483], mk: [312, 502], mt: [650, 317], cb: [342, 258], ca: [750, 167] },
      edges: 'a-bl bl-bm bm-B a-al al-am am-A a-mid mid-vent vent-mt mt-A vent-mk mk-B mt-d d-cb cb-B d-ca ca-A' },
    { id: 'summit', name: 'Summit', tip: 'Mapa novo: meio grande com ligação para os dois sites e quedas de sentido único.', real: true,
      nodes: { a: [490, 925], d: [517, 100], A: [925, 440], B: [125, 320], al: [692, 712], am: [700, 560], ag: [780, 440], lk: [651, 350], mb: [636, 485], mid: [505, 540], mt: [484, 420], mw: [484, 326], bt: [335, 610], bl: [270, 660], bm: [186, 491], bk: [325, 400], cb: [280, 190], ha: [692, 262], ca: [800, 265], cv: [945, 265] },
      edges: 'a-al a-bl al-am am-ag ag-A al-mid bl-bm bm-B bl-bt bt-mid mid-mt mid-mb mb-lk lk-ag mt-bk bk-B mw-lk mw-bk mw-d d-cb cb-B d-ha ha-ca ca-cv cv-A' },
    { id: 'sunset', name: 'Sunset', tip: 'Controle de meio é quase obrigatório.', real: true,
      nodes: { a: [533, 942], d: [500, 67], A: [817, 392], B: [92, 437], bl: [183, 625], bm: [92, 533], al: [717, 642], am: [812, 502], mid: [542, 632], mt: [500, 308], lk: [367, 450], mk: [592, 482], cb: [225, 300], ca: [802, 217] },
      edges: 'a-bl bl-bm bm-B a-al al-am am-A a-mid mid-mt mid-lk lk-B mid-mk mk-A lk-mt mk-mt d-cb cb-B d-ca ca-A mt-d bl-mid al-mid' }
  ];

  /* meta real: use = % de escolha por mapa, atk = % de rounds vencidos pelo ataque no circuito */
  MAPS.forEach(m => Object.assign(m, G.META[m.id], { meta: Object.keys(G.META[m.id].use).slice(0, 6) }));

  /* preços oficiais; power é a força da arma no duelo (regra do jogo) */
  const WEAPONS = {
    classic: { name: 'Classic', cost: 0, power: 0.55, cls: 'Pistola' },
    shorty: { name: 'Shorty', cost: 300, power: 0.57, cls: 'Pistola' },
    frenzy: { name: 'Frenzy', cost: 450, power: 0.63, cls: 'Pistola' },
    ghost: { name: 'Ghost', cost: 500, power: 0.66, cls: 'Pistola' },
    sheriff: { name: 'Sheriff', cost: 800, power: 0.74, cls: 'Pistola' },
    stinger: { name: 'Stinger', cost: 1100, power: 0.77, cls: 'SMG' },
    spectre: { name: 'Spectre', cost: 1600, power: 0.84, cls: 'SMG' },
    bucky: { name: 'Bucky', cost: 850, power: 0.73, cls: 'Escopeta' },
    judge: { name: 'Judge', cost: 1850, power: 0.86, cls: 'Escopeta' },
    marshal: { name: 'Marshal', cost: 950, power: 0.76, cls: 'Sniper' },
    outlaw: { name: 'Outlaw', cost: 2400, power: 0.97, cls: 'Sniper' },
    op: { name: 'Operator', cost: 4700, power: 1.30, cls: 'Sniper' },
    bulldog: { name: 'Bulldog', cost: 2050, power: 0.91, cls: 'Rifle' },
    guardian: { name: 'Guardian', cost: 2250, power: 0.95, cls: 'Rifle' },
    phantom: { name: 'Phantom', cost: 2900, power: 1.08, cls: 'Rifle' },
    vandal: { name: 'Vandal', cost: 2900, power: 1.10, cls: 'Rifle' },
    ares: { name: 'Ares', cost: 1600, power: 0.80, cls: 'Metralhadora' },
    odin: { name: 'Odin', cost: 3200, power: 0.98, cls: 'Metralhadora' }
  };

  /* Elencos: temporada 2026 (js/elencos.js). Parceiros: lista do ciclo 2027. */
  const PARTNERS = '100t g2 kru lev loud mibr nrg sen bbl fnc fut m8 kc th tl vit fs geng prx rrq t1 zeta ag blg edg jdg te tyl xlg'.split(' ');
  const TEAMS = G.ELENCOS.teams.map(t => Object.assign({}, t, { partner: PARTNERS.includes(t.id) }));
  const FREE_AGENTS = G.ELENCOS.free;

  const REGIONS = { AM: 'Américas', EMEA: 'EMEA', PAC: 'Pacífico', CN: 'China' };

  G.DATA = { ROLES, AGENTS, MAPS, WEAPONS, TEAMS, FREE_AGENTS, REGIONS };
})(typeof window !== 'undefined' ? window : globalThis);
