# Relatório — Missão #11 Ester Guys Pro (20/12/2026)

## Equipe (8/8 entregaram, nada inventado)
- **ChatGPT** (design/mapas): mecânica própria por mapa, modos e fluxo menu→lobby→contagem→classificação→vitória.
- **Gemini** (visual): logo inclinada própria, paleta céu/coral/menta, personagem low-poly, regras A07 (blob, Lambert, pixelRatio limitado).
- **DeepSeek** (física/rede): AABB menor eixo + protocolo WS; defendeu servidor autoritativo só com teclas.
- **Antigravity** (build): 1ª tentativa bloqueada (headless negou permissão de comando, sem contornar); 2ª só-texto entregou checklist sem bundler, Three local, mesma porta.
- **Qwen** (crítica): throttling térmico, memória, JSON WS, draw calls; checklist de consenso e testes no aparelho.
- **Kilo** (testes): plano T1–T5; exemplo em TCP cru — Mestre executou versão WebSocket real.
- **Codex** (código): AABB por deslocamento, coyote/jump-buffer, respawn seguro, câmera, passo fixo.
- **Copilot** (servidor): salas 6 letras, 15 Hz, anti-teleporte, token de reconexão, leaderboard.

## Consenso e divergências
- **Consenso:** leveza acima de tudo (sem sombras reais, blob, poucos materiais/luzes, pixelRatio baixo), salas com código, sync ~15 Hz, reconexão com token, bots rotulados.
- **Divergência:** DeepSeek/Copilot queriam servidor autoritativo completo; Mestre entregou física no cliente + servidor validando velocidade/limites/progresso e classificando (jogável já, anti-cheat limitado — registrado).
- **Qwen** pediu protocolo binário e testes térmicos antes de entregar; Mestre manteve JSON a 15 Hz (simples/depurável) e deixou testes térmicos/FPS para o aparelho real, sem prometer desempenho.

## O que o Mestre construiu e verificou
- `client/` Three.js local (vendor, sem CDN): menu/logo, Jogar, Multiplayer, Criar/Entrar sala,
  Personagens (12 cores/7 acessórios), Mapas (6), Config, lobby, contagem, classificação, vitória;
  personagem animado (correr/pular/cair/comemorar), câmera 3ª pessoa, joystick+PULAR / WASD+espaço+mouse,
  física com móveis/barras/pêndulos/trampolins/checkpoint/respawn, 4 modos, bots rotulados,
  áudio WebAudio com volume/mudo, localStorage (config+recorde), HUD com FPS medido.
- `server/server.js` Node zero-dependência: HTTP+WebSocket mesma porta, salas/código,
  snapshot 15 Hz, contagem/classificação no servidor, anti-teleporte, rate-limit, reconexão 60 s.
- **Teste real executado:** `node tests/test-multiplayer.js` → **12/12 passaram**
  (HTTP, cliente, Three local, sala/código, 2 jogadores, código errado, contagem,
  sincronização de posição, anti-teleporte, reconexão, token errado).
- Sintaxe de `game.js`/`server.js` validada com `node --check`.

## Limitações / próximos passos
1. Testar no **A07 e no PC do Ezequiel**: FPS real, joystick, aquecimento (checklist do Qwen).
2. **Internet:** hospedar o servidor (README) — hoje só local/Wi-Fi, nada público no ar.
3. Evoluções possíveis: servidor autoritativo, protocolo binário, mergulho/impulso, mais mapas.
- Teste visual no navegador da equipe: **não foi possível** — o navegador não alcança o `localhost` desta máquina (erro ao abrir http://localhost:3000). Por isso FPS/tela **não** foram medidos aqui; a verificação real foi o teste automatizado 12/12 + sintaxe. Primeiro teste visual é no A07/PC do Ezequiel.
