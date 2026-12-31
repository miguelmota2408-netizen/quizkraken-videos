/* Gera js/rotas.js: o caminho de cada ligação sobre o piso dos minimapas de img/maps, e o próprio piso (PISO).
 * Uso: node tools/gerar_rotas.js (requer Playwright) */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
(async () => {
  const browser = await chromium.launch(), page = await browser.newPage();
  await page.goto('file://' + path.join(root, 'index.html'));
  const out = {}, floor = {};
  for (const f of fs.readdirSync(path.join(root, 'img/maps'))) {
    const id = f.replace('.png', ''), url = 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'img/maps', f)).toString('base64');
    out[id] = await page.evaluate(async ([a, b]) => {
      const { routes: r, floor } = await Imagens.buildFor(a, b);
      Object.keys(r).forEach(k => { r[k] = r[k].map(p => p.map(Math.round)); });
      return [r, floor];
    }, [id, url]).then(([r, f]) => { floor[id] = f; return r; });
    const want = await page.evaluate(x => DATA.MAPS.find(m => m.id === x).edges.split(' ').filter(e => !/[~^]/.test(e)).length, id);
    console.log(id, Object.keys(out[id]).length + '/' + want);
  }
  fs.writeFileSync(path.join(root, 'js/rotas.js'), '/* GERADO por tools/gerar_rotas.js */\nglobalThis.ROTAS=' + JSON.stringify(out) + ';\nglobalThis.PISO=' + JSON.stringify(floor) + ';\n');
  await browser.close();
})();
