# 🎮 Ester Guys Pro

Jogo 3D **original** de corrida de obstáculos para **navegador** (sem APK, sem instalar),
em português, feito para celular fraco (ex.: Galaxy A07) e PC fraco.
Inspirado no gênero, **sem copiar** Stumble Guys / Fall Guys (nome, visual, mapas e código próprios).

## ▶️ Como jogar (neste aparelho)

Pré-requisito: [Node.js](https://nodejs.org) instalado (qualquer versão recente).
**Não precisa `npm install`** — o servidor não tem dependências e o Three.js já vem na pasta.

```bash
cd ester-guys-pro
node server/server.js
```

Abra no navegador: **http://localhost:3000**

- **JOGAR**: partida contra 7 bots (rotulados "Bot • nome" — nunca fingimos que são pessoas).
- **MULTIPLAYER**: crie uma sala, passe o **código de 6 letras** e joguem juntos de verdade.

## 📱 Jogar com amigos no mesmo Wi-Fi

1. Rode `node server/server.js` no PC (ou no celular com Termux).
2. O terminal mostra o endereço da rede, ex.: `http://192.168.0.10:3000`.
3. Cada amigo abre **esse endereço** no navegador do celular/PC (mesmo Wi-Fi).
4. Um cria a sala → passa o código → os outros entram → dono aperta **COMEÇAR PARTIDA**.

> Se não abrir, libere a porta 3000 no firewall do PC e confira se todos estão no mesmo Wi-Fi
> (alguns roteadores têm "isolamento de clientes/AP isolation" — desative se precisar).

## 🌍 Jogar pela internet (amigos em outra casa)

O jogo está **pronto para hospedar**, mas **não existe servidor público no ar** até você hospedar:

- Suba a pasta num serviço que rode Node (ex.: Render, Railway, Fly.io, uma VPS).
- Comando de start: `node server/server.js` — o servidor usa `process.env.PORT` automaticamente.
- O cliente usa `wss://` automaticamente em HTTPS. Passe o link + código da sala pros amigos.

## 🕹️ Controles

| | PC | Celular |
|---|---|---|
| Mover | WASD ou setas | Joystick virtual (esquerda) |
| Pular | Espaço | Botão **PULAR** (direita) |
| Câmera | Arrastar o mouse | Arrastar a tela |

## 🗺️ Mapas e modos

**Mapas:** Corrida Insana • Montanha Maluca • Arena Giratória • Ponte do Caos •
Paraíso Tropical • Sobrevivência Extrema (arena que encolhe).

**Modos:** 🏁 Corrida • 🛡️ Sobrevivência • ❌ Eliminação (3 vidas) • 🎯 Treino (bots).
Nos mapas de arena, sobrevivência é o modo natural; nos de pista, corrida/eliminação.

Tem ainda: menu com logo própria, personagens (12 cores + 7 acessórios), lobby,
contagem 3-2-1-JÁ sincronizada, classificação ao vivo, tela de vitória, áudio gerado
(WebAudio: menu/pulo/colisão/vitória) com volume/mudo, recorde por mapa e configurações
salvas no navegador (localStorage), contador de FPS no HUD.

## ⚙️ Como funciona por dentro

```
ester-guys-pro/
├── client/            # jogo (Three.js local em vendor/, sem CDN)
│   ├── index.html     # telas: menu, multiplayer, lobby, personagens, mapas, config
│   ├── style.css
│   └── game.js        # física, mapas, bots, controles, áudio, rede
├── server/server.js   # Node puro: HTTP + WebSocket (RFC 6455) na mesma porta
└── tests/             # teste real de multiplayer (2 clientes)
```

- **Multiplayer real:** salas com código, sincronização de posição/animação a 15 Hz,
  obstáculos determinísticos pela mesma semente+relógio do servidor, contagem e
  classificação no servidor, **validação anti-teleporte**, limite de mensagens,
  **reconexão com token** (60 s para voltar sem perder a vaga), até 12 por sala.
- **Física:** gravidade, colisão AABB com plataformas, plataformas móveis que carregam,
  barras giratórias e pêndulos que empurram, trampolins, checkpoints e respawn.
- **Leve:** qualidade "Leve" padrão (pixelRatio 1, sem sombras pesadas — sombra blob),
  poucos materiais/luzes, geometrias reutilizadas, passo de física fixo 1/60.
  A meta é 30–60 FPS no A07, mas **isso só se confirma testando no aparelho** (veja o FPS no HUD).

## ✅ Testes

```bash
node tests/test-multiplayer.js
```

Sobe o servidor e verifica: HTTP, cliente e Three.js servidos, criação de sala/código,
2 jogadores no lobby, código errado recusado, contagem sincronizada, posição sincronizada
entre clientes, anti-teleporte, reconexão com token e token errado recusado.

## ⚠️ Limitações honestas

- FPS real no A07/PC do Ezequiel **ainda não medido** — testar no aparelho (HUD mostra FPS).
- Sem servidor público hospedado: internet só depois de hospedar (acima).
- A física roda no cliente (servidor valida velocidade/limites e classifica); não é
  anti-cheat profissional.
- Bots são simples (seguem rota); servem para treino/preencher, sempre rotulados.
- Pausa só no solo; no multiplayer a partida continua.
