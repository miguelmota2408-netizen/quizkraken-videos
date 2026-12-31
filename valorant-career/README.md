# Protocolo Coach

Simulador de carreira de técnico, inspirado no circuito competitivo de Valorant. Projeto de fã, não oficial,
sem vínculo com a Riot Games.

## Como jogar
Abra `index.html` no navegador (não precisa instalar nada). O progresso fica salvo no próprio navegador.
Saves da primeira versão não abrem mais, porque o calendário mudou.

1. Escolha a dificuldade e **assuma um time** ou **crie um do zero**. Há um tutorial opcional de seis telas (botão **Ajuda**).
2. Entre as competições: treine, negocie, contrate a comissão técnica.
3. Nas partidas: veto, agentes e, round a round, tática, site e **compra** (por jogador, com drops). Há timeout,
   modo automático e velocidade.

A carreira começa na temporada 2027 com os **elencos de 2026**: 149 times, 760 jogadores e 55 agentes livres.
As notas saem das estatísticas do ano no vlr.gg, e cada jogador tem **valor de mercado**.

| Dificuldade | O que muda |
|---|---|
| Fácil | Vantagem em jogo (+4), mais dinheiro, multas menores, diretoria paciente |
| Médio | Vantagem pequena (+2) e orçamento folgado |
| Difícil | Sem vantagem, multas 25% mais caras, diretoria exigente |
| Extremo | Coach só orienta no início do mapa, intervalo e timeout; compra é do time; cansaço; barreira de idioma; notas dos rivais aproximadas; clubes recusam vender; orçamento apertado |

O Extremo busca realismo, mas continua sendo uma simulação. Lesões não existem, por decisão do projeto.

## Economia dos rounds
Preços das 18 armas, coletes e bônus de derrota seguem o jogo. O dinheiro zera na troca de lado e na prorrogação.
Dá para mudar a compra de cada jogador, passar arma para um colega e definir quando economizar. O painel mostra uma
leitura do dinheiro do rival e, no fim, o desempenho por tipo de compra.

## Partida e meta
- Cada jogador tem posição contínua, anda na velocidade do jogo pelas rotas do mapa e só atira em quem vê: a reta entre
  os dois precisa ficar toda sobre o piso do minimapa. Quem vê um inimigo de perto para e luta.
- A força da composição vem do **meta real**: a porcentagem de times que usam cada agente em cada mapa. Meta pesa mais que
  gosto do jogador e função. Se os times de verdade jogam sem uma função no mapa, a falta dela não é punida.
- **Flex**: quatro jogadores cobrem duelista, controlador, iniciador e sentinela; o quinto faz a segunda função que o mapa
  pede, medida pelo uso real. O coach escolhe o flex na aba Elenco ou na tela de agentes.
- Jogos que ninguém assiste usam um modo rápido: mesmos duelos, economia e composição, sem posições no mapa.
- A vantagem de ataque ou defesa em cada mapa é ajustada para se aproximar da do circuito.

## Circuito
Classificatória → Kickoff → Challengers 1 → Masters Seoul → Cup 1 → Challengers 2 → Masters València →
Esports World Cup → Cup 2 → Champions Austin → offseason, com as classificatórias abertas entre eles.

O **tier 2** são 13 ligas Challengers com nomes e times de 2026. No calendário real de 2027 a Riot trocou os
Challengers por classificatórias abertas; o jogo mantém as duas coisas.

## Comissão técnica
Assistente técnico, analista, preparador mental e olheiro. São pessoas genéricas, com nível e salário, e cada um muda algo:
treino, leitura do rival, moral e pressão, informação do mercado.

## Imagens
Minimapas, ícones de agentes e logos dos times ficam em `img/maps`, `img/agents` e `img/teams`, **fora do git**: são da
Riot Games e dos clubes, e este repositório é público. Sem a pasta, o jogo usa desenhos em blocos e siglas. No botão **Imagens** também dá para adicionar arquivos
(o nome precisa conter o nome do mapa ou do agente). Três times (X-CAST, So:sweet e TEAM EGO) não têm logo
no vlr.gg e aparecem com a sigla.

## O que é simplificado
- Formatos de torneio, pontos para o Champions, premiações, salários e orçamentos são regras do jogo.
- Habilidades são cargas compradas que dão vantagem em duelos; não são simuladas uma a uma. Ultimates são um bônus.
- Notas, salários e a maioria dos capitães são estimativas. Idade com `~` é a média do time (ver `docs/PESQUISA.md`).

## Regerar dados
    python3 -I tools/gerar_elencos.py stats.json js/elencos.js stats2.json times2.json tools/nascimentos.txt
    node tools/gerar_rotas.js      # rotas dos 13 mapas, a partir de img/maps
    python3 -I tools/coletar_meta.py js/meta.js   # uso de agentes por mapa, do vlr.gg
    node tools/calibrar.js         # equilíbrio de cada mapa (cerca de 2 minutos)
    python3 -I tools/preparar_logos.py originais img/teams   # logos legíveis no fundo escuro

Os `.json` são coletas do vlr.gg e não estão no repositório. Para corrigir uma idade, edite `tools/nascimentos.txt`.

## Testes
    node tests/balance.js   # equilíbrio do motor
    node tests/career.js    # várias temporadas completas
    node tests/ui.js        # interface no Chromium (requer Playwright)

Fontes Bebas Neue e Barlow sob a SIL Open Font License (`fonts/OFL-LICENSE.txt`).
