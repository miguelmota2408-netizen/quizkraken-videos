/* Teste de interface no Chromium: node tests/ui.js [pasta-para-capturas] */
const { chromium } = require('playwright');
const path = require('path');
const shots = process.argv[2];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  page.on('dialog', d => d.accept());
  await page.goto('file://' + path.join(__dirname, '..', 'index.html'));
  const shot = name => shots && page.screenshot({ path: `${shots}/${name}.png` });
  const click = sel => page.click(sel);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await shot('01-titulo');

  await click('[data-do=newPick]');
  await shot('02-times');
  await click('[data-do=diff][data-arg=extremo]');
  await click('[data-do=take][data-arg=loud]');
  await shot('03-central');
  for (const tab of ['elenco', 'mercado', 'treino', 'torneio', 'circuito', 'taticas', 'historia']) await click(`nav [data-arg=${tab}]`);
  for (const tab of ['elenco', 'mercado']) { await click(`nav [data-arg=${tab}]`); await shot('extra-' + tab); }
  await click('nav [data-arg=treino]');
  await click('[data-do=train][data-arg=team]');
  await click('nav [data-arg=central]');
  await click('[data-do=play]');
  await click('[data-do=startMatch]');
  while (await page.$('[data-do=veto]:not([disabled])')) await click('[data-do=veto]:not([disabled])');
  await shot('04-veto');
  await click('[data-do=toAgents]');
  await shot('05-agentes');
  await click('[data-do=startMap]');
  await click('[data-do=speed][data-arg="4"]');
  await click('[data-do=order][data-arg="def:auto"], [data-do=order][data-arg="atk:auto"]');
  await click('[data-do=round]');
  await page.waitForTimeout(1800);
  await shot('06-round');
  await click('[data-do=skip]:not([disabled])').catch(() => {});
  await click('[data-do=timeout]');
  for (let map = 0; map < 3; map++) {
    await click('[data-do=simMap]');
    await click('[data-do=mapEnd]');
    if (map === 0) await shot('07-estatisticas');
    if (await page.$('[data-do=leave]')) break;
    await click('[data-do=nextMap]');
    await click('[data-do=startMap]');
  }
  await click('[data-do=leave]');

  /* temporada inteira por cliques */
  let guard = 0;
  while (guard++ < 300) {
    if (await page.$('[data-do=next]')) {
      const last = (await page.textContent('[data-do=next]')).startsWith('Iniciar');
      await click('[data-do=next]');
      if (last) break;
    } else if (await page.$('[data-do=quickMatch]')) await click('[data-do=quickMatch]');
    else if (await page.$('[data-do=play]')) await click('[data-do=play]');
    else break;
  }
  const year = await page.evaluate(() => window.UI.st.year);
  if (year !== 2028) errors.push('temporada não avançou: ' + year);
  await page.reload();
  await click('[data-do=continue]');

  await click('[data-do=quit]');
  await click('[data-do=newCreate]'); // pede confirmação porque há save
  await click('[data-do=newCreate]');
  await click('[data-do=home]');
  await click('[data-do=import]');
  await page.fill('#impText', await page.evaluate(() => localStorage.getItem('protocolo-coach-save')));
  await click('[data-do=importText]');
  await click('[data-do=quit]');
  await click('[data-do=newCreate]');
  await click('[data-do=newCreate]');
  await page.fill('[data-input=cName]', 'Kraken <Test>');
  await page.fill('[data-input=cTag]', 'krk');
  for (let i = 0; i < 5; i++) await page.locator('tr:not(.me) [data-do=pick]:not([disabled])').nth(12 + i).click();
  await shot('08-criar');
  await click('[data-do=found]');
  await click('[data-do=play]');
  await shot('09-novo-time');

  await page.setViewportSize({ width: 390, height: 800 });
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (over > 2) errors.push('rolagem horizontal no celular: ' + over);
  await shot('10-celular');

  console.log(errors.length ? errors.join('\n') : 'interface ok');
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})();
