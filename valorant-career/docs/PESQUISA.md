# Pesquisa (31/12/2026)

Elencos e estatísticas vêm das páginas do vlr.gg. Circuito, mapas, agentes e idades vêm de resumos de busca.

## Circuito 2027
- 32 parceiros, 8 por região. Kickoff com 12 times (8 parceiros + 4 das classificatórias; na China a divisão é outra).
- Kickoff → Masters Seoul → Cup 1 → Masters València → Cup 2 → Champions Austin.
- Esports World Cup 2027 confirmada com Valorant; sem datas anunciadas, a posição no calendário é escolha do jogo.
- Não há liga Challengers em 2027. As 13 do jogo usam nomes e times de 2026, porque o projeto pede tier 2.
- Cidades e datas do Cup 2, formatos, premiações e pontos são estimativas.
- Mapas na rotação: Abyss, Bind, Corrode, Haven, Lotus, Summit, Sunset (a rotação deve mudar em janeiro).
- 30 agentes; o mais novo é Hush (duelista).

## Elencos (temporada 2026)
- Origem: estatísticas dos eventos principais e dos Challengers de 2026 no vlr.gg.
- Cada jogador fica no último time pelo qual jogou; titulares são os cinco com mais rounds no último evento do time.
- **Nota**: rating médio do ano, com bônus para eventos internacionais e escala menor no tier 2.
  **Função e agentes**: os que de fato jogou.
- **Capitães** conferidos por busca: erde, vora, Jamppi, Avez, nAts, xavi8k, Francis, SiuFatBB, K1ra e WsLeo.
  Os demais são estimativa.
- Dez times de Challengers ficaram de fora por não terem cinco jogadores com dados.
- Parceiros seguem a lista de 2027. Crazy Raccoon, GAM e Weibo ficam de fora porque não aparecem nos eventos de 2026.
- Jovens marcados como "fictício" são gerados pelo jogo para repor o mercado.

## Idades
- Buscadas por nick, em 31/12/2026. Datas em `tools/nascimentos.txt`; o jogo usa 2026 menos o ano de nascimento.
- Data encontrada: 249 de 255 no primeiro escalão, 240 de 505 no Challengers e 45 de 55 agentes livres.
- Sem data: média das idades conhecidas do time. Em 21 times do Challengers não há nenhuma; aí a idade é um valor
  fixo entre 18 e 23. Agentes livres usam a média geral. Todas essas aparecem com `~`.
- Quase todas vêm de um site só (Esports Charts, eGamersWorld ou ProSettings), sem segunda conferência.

## Mapas
- Treze minimapas reais, lidos para gerar sites e rotas (`tools/gerar_rotas.js`). Imagens e nomes de lugares:
  `snowccat/valorant-ai` e `naithai/valorant-minimap-coach`, no Hugging Face.
- As imagens não vão para o repositório. O Valoplant não foi usado: o site é bloqueado no ambiente de trabalho.
- Summit: minimapa e nomes de lugares de `valorant-api.com`.
- Quedas de sentido único são tratadas como passagem comum.

## Meta de agentes
- Porcentagem de escolha por mapa nas páginas de agentes do vlr.gg: Champions 2026, Stage 2, torneios de fim de ano e
  classificatórias do Kickoff 2027 (coleta em 31/12/2026). Eventos fortes e recentes pesam mais.
- Fracture, Icebox e Pearl estão fora da rotação: 60% vem de eventos de 2025 e do começo de 2026, 40% do meta geral de hoje.
- Limite: portas, caixas, alturas e fumaças não bloqueiam a visão na simulação.

## Logos
- 146 dos 149 times, das páginas de time do vlr.gg. Logos escuros foram clareados ou ganharam uma placa clara.

## Principais fontes
- https://www.talkesport.com/news/valorant/vct-2027-rosters/
- https://www.thespike.gg/valorant/news/vct-2027-roster-changes/9236
- https://www.sheepesports.com/en/val/transfers/china
- https://esports.gg/news/valorant/all-32-partnered-teams-for-vct-2027/
- https://dotesports.com/valorant/news/vct-2027-roadmap
- https://www.hotspawn.com/valorant/news/valorant-map-pool
- https://www.vlr.gg (páginas de evento e de time)
- https://escharts.com/players, https://egamersworld.com/valorant e https://prosettings.net/players (idades)
- https://esportsworldcup.com/en/news/valorant-returns-to-ewc27
