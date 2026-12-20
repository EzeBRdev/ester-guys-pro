# 🎮 Ester Guys Pro

Jogo 3D **original** de corrida de obstáculos para **navegador** (sem APK, sem instalar),
em português, feito para celular fraco (ex.: Galaxy A07) e PC fraco.
Inspirado no gênero, **sem copiar** Stumble Guys / Fall Guys (nome, visual, mapas e código próprios).

## ▶️ Jogar agora (GitHub Pages)

**https://ezebrdev.github.io/ester-guys-pro/**

Abre direto no navegador do celular ou PC. No Pages o modo é **solo contra 7 bots**
(rotulados "Bot • nome" — nunca fingimos que são pessoas), porque o Pages é hospedagem
estática e não roda o servidor do multiplayer. Para jogar com amigos, veja abaixo.

## ⬇️ Baixar

- **ZIP:** no repositório, botão verde **Code → Download ZIP**, depois descompacte.
- **Clone:** `git clone https://github.com/EzeBRdev/ester-guys-pro.git`

Pré-requisito para rodar local: [Node.js](https://nodejs.org) (qualquer versão recente).
**Não precisa `npm install`** — o servidor não tem dependências e o Three.js já vem na pasta.

## 💻 Rodar local / 📱 mesmo Wi-Fi (multiplayer)

```bash
cd ester-guys-pro
node server/server.js
```

- Neste aparelho: abra **http://localhost:3000**
- Com amigos no mesmo Wi-Fi: o terminal mostra o endereço da rede
  (ex.: `http://192.168.0.10:3000`); cada amigo abre esse endereço no navegador.
- Um cria a sala → passa o **código de 6 letras** → os outros entram →
  o dono aperta **COMEÇAR PARTIDA**.

> Se não abrir, libere a porta 3000 no firewall do PC e confira se todos estão no
> mesmo Wi-Fi (alguns roteadores têm "isolamento de clientes/AP isolation" — desative
> se precisar).

## 🌍 Multiplayer pela internet (amigos em outra casa)

Não existe servidor público no ar: hospede a pasta num serviço que rode Node
(ex.: Render, Railway, Fly.io, uma VPS) com start `node server/server.js`
(o servidor usa `process.env.PORT` automaticamente; o cliente usa `wss://` em HTTPS).
Passe o link + código da sala pros amigos.

## 🕹️ Controles

| | PC | Celular |
|---|---|---|
| Mover | WASD ou setas | Joystick virtual (esquerda) |
| Pular | Espaço | Botão **PULAR** (direita) |
| Câmera | Arrastar o mouse | Arrastar a tela |

## 🗺️ Mapas, modos e visual (v2)

**Mapas:** Corrida Insana • Montanha Maluca • Arena Giratória • Ponte do Caos •
Paraíso Tropical • Sobrevivência Extrema (arena que encolhe).

**Modos:** 🏁 Corrida • 🛡️ Sobrevivência • ❌ Eliminação (3 vidas) • 🎯 Treino (bots).

**Visual v2:** céu degradê, nuvens e ilhas flutuantes, luz hemisfério + direcional
com brilho especular suave, cores vivas, partículas no pulo/aterrissagem/chegada,
confete e pódio na vitória, menu com fundo 3D animado e personagem girando,
personagens com 12 cores + 7 acessórios e nome flutuante, HUD limpo com FPS,
**qualidade adaptativa** (se o FPS cair, o jogo reduz pixelRatio/partículas sozinho
e volta a subir quando sobra folga).

> Realismo fotográfico pesado não roda em celular fraco: a v2 entrega o máximo
> visual mantendo a meta de **30–60 FPS** no A07/PC fraco. O FPS real só se confirma
> no aparelho — o HUD mostra o contador ao vivo.

Tem ainda: lobby, contagem 3-2-1-JÁ sincronizada, classificação ao vivo, áudio gerado
(WebAudio: menu/pulo/colisão/vitória) com volume/mudo, recorde por mapa e
configurações salvas no navegador (localStorage).

## ⚙️ Como funciona por dentro

```
ester-guys-pro/
├── client/            # jogo (Three.js local em vendor/, sem CDN)
│   ├── index.html     # telas: menu, multiplayer, lobby, personagens, mapas, config
│   ├── style.css
│   ├── game.js        # física, mapas, bots, controles, áudio, rede
│   └── visual.js      # v2: céu, nuvens/ilhas, partículas, qualidade adaptativa
├── server/server.js   # Node puro: HTTP + WebSocket (RFC 6455) na mesma porta
└── tests/             # testes de multiplayer e da camada visual
```

- **Multiplayer real:** salas com código, sincronização de posição/animação a 15 Hz,
  obstáculos determinísticos pela mesma semente+relógio do servidor, contagem e
  classificação no servidor, **validação anti-teleporte**, limite de mensagens,
  **reconexão com token** (60 s para voltar sem perder a vaga), até 12 por sala.
- **Física:** gravidade, colisão AABB com plataformas, plataformas móveis que carregam,
  barras giratórias e pêndulos que empurram, trampolins, checkpoints e respawn.
- **Leve:** poucos materiais (com cache por cor), luzes sem shadow map (sombra blob),
  nuvens/ilhas/partículas instanciadas ou em pool, passo de física fixo 1/60.

## ✅ Testes

```bash
node tests/test-multiplayer.js
node tests/test-visual.mjs
```

## ⚠️ Limitações honestas

- FPS real em cada aparelho **só se confirma testando nele** (HUD mostra FPS).
- No GitHub Pages só há modo solo (bots); multiplayer exige o servidor Node
  local/Wi-Fi ou hospedado.
- A física roda no cliente (servidor valida velocidade/limites e classifica);
  não é anti-cheat profissional.
- Bots são simples (seguem rota); servem para treino/preencher, sempre rotulados.
- Pausa só no solo; no multiplayer a partida continua.
