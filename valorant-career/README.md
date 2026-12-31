# Protocolo Coach

Simulador de carreira de técnico, inspirado no circuito competitivo de Valorant. Projeto de fã, não oficial,
sem vínculo com a Riot Games. Não usa logos, artes, minimapas nem fontes oficiais.

## Como jogar
Abra `index.html` no navegador (não precisa instalar nada). O progresso fica salvo no próprio navegador.

1. **Assumir um time** (parceiros e Tier 2 das quatro regiões) ou **criar um time do zero**.
2. Treine e negocie nos intervalos.
3. Nas partidas: veto, agentes e, round a round, tática, site e compra. Há timeout, modo automático e velocidade.
4. Temporada: Classificatória → Kickoff → Masters Seoul → Open e Cup 1 → Masters València → Open e Cup 2 →
   Champions Austin → offseason.

## O que é simplificado
- Formatos de torneio, pontuação para o Champions, premiações por colocação, salários e orçamentos são regras do jogo.
- Utilitários dão vantagem em duelos; habilidades não são simuladas uma a uma. Ultimates são um bônus no duelo.
- Os mapas 2D são esquemas próprios, não réplicas.
- Notas dos jogadores são estimativas. Para mudar um elenco, edite `js/data.js`.

## Testes
    node tests/balance.js   # equilíbrio do motor
    node tests/career.js    # várias temporadas completas
    node tests/ui.js        # interface no Chromium (requer Playwright)

Fontes Bebas Neue e Barlow sob a SIL Open Font License (`fonts/OFL-LICENSE.txt`).
