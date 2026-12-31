/* Tutorial curto e opcional: abre pelo título, pelo menu ou pelo aviso da primeira carreira. */
(function (G) {
  'use strict';
  const KEY = 'protocolo-coach-tutorial', A = G.UI.actions;
  const STEPS = [
    ['Você é o técnico', 'Não dá para controlar a mira de ninguém. Você monta o elenco, contrata a comissão, treina, faz o veto e decide <b>tática, site e compra</b> de cada round. Seu objetivo na temporada aparece na aba <b>Central</b>.'],
    ['Entre os campeonatos', 'Cada intervalo dá direito a <b>um treino</b>. Quando a janela está aberta, compre e venda na aba <b>Mercado</b>. Na aba <b>Comissão</b>, um analista, um assistente, um preparador mental e um olheiro melhoram o time de verdade, mas custam salário.'],
    ['Antes do jogo', 'No <b>veto</b>, bana onde o rival é forte e escolha onde você tem mais domínio. Depois escolha os cinco agentes. O que mais pesa é o <b>meta do mapa</b>: a % embaixo de cada agente mostra quantos times do circuito real o usam ali. Quatro jogadores cobrem as quatro funções e o <b>flex</b> faz a segunda que o mapa pede.'],
    ['Economia dos rounds', 'Vitória paga $3.000. Derrotas seguidas pagam $1.900, $2.400 e $2.900. Compra completa custa cerca de <b>$3.900 por jogador</b>. Se perder o round for te deixar abaixo disso, vale fazer <b>eco</b> agora para comprar tudo no próximo. Quem sobrevive mantém a arma.'],
    ['Durante o round', 'Em <b>Ajustar compra</b> dá para escolher arma, colete e habilidades de cada um; quem tem dinheiro sobrando compra para o colega. Você tem dois <b>timeouts</b> por mapa: levantam a moral e mostram a tendência do rival.'],
    ['O caminho da temporada', 'Parceiros começam no Kickoff. Os outros passam pelas <b>classificatórias abertas</b> e disputam as ligas <b>Challengers</b>. As Cups e o Kickoff levam aos Masters, e os pontos somados levam ao Champions. Bom jogo!']
  ];
  const seen = () => { try { return localStorage.getItem(KEY); } catch (e) { return '1'; } };
  const done = () => { try { localStorage.setItem(KEY, '1'); } catch (e) { /* sem armazenamento */ } };
  function open(i) {
    let box = document.getElementById('tutorial');
    if (!box) { box = document.createElement('div'); box.id = 'tutorial'; box.className = 'modal'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Tutorial'); document.body.appendChild(box); }
    const [title, text] = STEPS[i], last = i === STEPS.length - 1;
    box.innerHTML = `<div class="panel tut"><div class="cond red">Tutorial · ${i + 1} de ${STEPS.length}</div><h2>${title}</h2><p>${text}</p>
      <div class="row between"><button class="sm" id="tutClose">${last ? 'Fechar' : 'Pular tutorial'}</button><span class="row">${i ? '<button id="tutBack">Voltar</button>' : ''}<button class="primary" id="tutNext">${last ? 'Entendi' : 'Próximo'}</button></span></div></div>`;
    const close = () => { done(); box.remove(); if (G.UI.screen === 'game') G.UI.render(); };
    box.querySelector('#tutClose').onclick = close;
    box.querySelector('#tutNext').onclick = () => (last ? close() : open(i + 1));
    if (i) box.querySelector('#tutBack').onclick = () => open(i - 1);
    box.querySelector('#tutNext').focus();
  }
  A.tutorial = () => open(0);
  A.tutSkip = () => { done(); G.UI.render(); };
  G.UI.tutorialHint = () => (seen() ? '' : '<div class="panel row between" style="margin-bottom:16px"><span>Primeira carreira? O tutorial tem seis telas curtas.</span><span class="row"><button class="primary sm" data-do="tutorial">Ver tutorial</button><button class="sm" data-do="tutSkip">Dispensar</button></span></div>');
})(window);
