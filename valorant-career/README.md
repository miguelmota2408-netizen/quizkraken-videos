# Protocolo Coach

Simulador de carreira de técnico, inspirado no circuito competitivo de Valorant. Projeto de fã, não oficial,
sem vínculo com a Riot Games. Não usa logos, artes, minimapas nem fontes oficiais.

## Como jogar
Abra `index.html` no navegador (não precisa instalar nada). O progresso fica salvo no próprio navegador.

1. Escolha a dificuldade e **assuma um time** ou **crie um do zero**.

A carreira começa na temporada 2027 com os **elencos de 2026** (62 times, 380 jogadores). As notas saem das
estatísticas reais do ano no vlr.gg, e cada jogador tem **valor de mercado**: dá para comprar pela multa e vender.

| Dificuldade | O que muda |
|---|---|
| Fácil | Vantagem em jogo (+4), mais dinheiro, multas menores, diretoria paciente |
| Médio | Vantagem pequena (+2) e orçamento folgado |
| Difícil | Sem vantagem, multas 25% mais caras, diretoria exigente |
| Extremo | Coach só orienta no início do mapa, intervalo e timeout; compra é do time; cansaço; barreira de idioma; notas dos rivais aproximadas; clubes recusam vender; orçamento apertado |

O Extremo busca realismo, mas continua sendo uma simulação: não há lesões, negociação em várias etapas nem
habilidades simuladas uma a uma.
2. Treine e negocie nos intervalos.
3. Nas partidas: veto, agentes e, round a round, tática, site e compra. Há timeout, modo automático e velocidade.
4. Temporada: Classificatória → Kickoff → Masters Seoul → Open e Cup 1 → Masters València → Open e Cup 2 →
   Champions Austin → offseason.

## O que é simplificado
- Formatos de torneio, pontuação para o Champions, premiações por colocação, salários e orçamentos são regras do jogo.
- Utilitários dão vantagem em duelos; habilidades não são simuladas uma a uma. Ultimates são um bônus no duelo.
- Os mapas 2D são esquemas próprios, não réplicas.
- Notas, idades e salários são estimativas. Para mudar um elenco, edite `js/elencos.js` (gerado por `tools/gerar_elencos.py`).

## Testes
    node tests/balance.js   # equilíbrio do motor
    node tests/career.js    # várias temporadas completas
    node tests/ui.js        # interface no Chromium (requer Playwright)

Fontes Bebas Neue e Barlow sob a SIL Open Font License (`fonts/OFL-LICENSE.txt`).
