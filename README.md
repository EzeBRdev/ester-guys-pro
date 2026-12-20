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

## 🗺️ Mapas, modos e visual (v3)

**Mapas:** Corrida Insana • Montanha Maluca • Arena Giratória • Ponte do Caos •
Paraíso Tropical • Sobrevivência Extrema (arena que encolhe).

**Modos:** 🏁 Corrida • 🛡️ Sobrevivência • ❌ Eliminação (3 vidas) • 🎯 Treino (bots).

**Visual v3 (qualidade máxima):** sombras reais suaves (PCFSoft, câmera de sombra
seguindo o jogador), materiais PBR com **texturas procedurais** (grama, areia,
pedra, madeira, água, lava, confete), bordas claras nas plataformas, decoração
densa (árvores, bandeiras, arcos de largada/chegada, nuvens e ilhas com árvores),
céu com sol e halo, neblina suave, **tone mapping ACES** + antialias e pixelRatio
maior no tier alto. Personagem remodelado (cabeça separada, mochila nas costas,
acessório preso na cabeça), nomes flutuantes pequenos por distância e HUD mobile
sem sobreposição (classificação colapsável, mensagem em área livre).

**Pulo v3:** o toque no botão PULAR (ou espaço) entra numa **fila com buffer +
coyote time** no instante em que aperta — não depende de segurar o dedo, e tem
teste automatizado (`tests/test-jump.mjs`).

**Qualidade adaptativa:** o tier alto é pesado e bonito de propósito; se o FPS
cair, o jogo desce sozinho (pixelRatio, sombras, partículas, decoração) antes de
chegar aos 30, e volta a subir quando sobra folga. Dá para travar em
Leve/Normal/Alta nas Configurações.

> O FPS real da v3 só se confirma no aparelho — o HUD mostra o contador ao vivo.
> Se ficar abaixo de 30 mesmo adaptando, baixe para **Leve** nas Configurações.

Tem ainda: lobby, contagem 3-2-1-JÁ sincronizada, classificação ao vivo, áudio gerado
(WebAudio: menu/pulo/colisão/vitória) com volume/mudo, recorde por mapa e
configurações salvas no navegador (localStorage).

## ⚙️ Como funciona por dentro

```
ester-guys-pro/
├── client/            # jogo (Three.js local em vendor/, sem CDN)
│   ├── index.html     # telas: menu, multiplayer, lobby, personagens, mapas, config
│   ├── style.css
│   ├── game.js        # mapas, bots, controles, áudio, rede
│   ├── physics.js     # física pura (pulo com buffer/coyote), testável em Node
│   └── visual.js      # v3: céu c/ sol, sombras, texturas, qualidade adaptativa
├── server/server.js   # Node puro: HTTP + WebSocket (RFC 6455) na mesma porta
└── tests/             # pulo, multiplayer e camada visual
```

- **Multiplayer real:** salas com código, sincronização de posição/animação a 15 Hz,
  obstáculos determinísticos pela mesma semente+relógio do servidor, contagem e
  classificação no servidor, **validação anti-teleporte**, limite de mensagens,
  **reconexão com token** (60 s para voltar sem perder a vaga), até 12 por sala.
- **Física:** gravidade, colisão AABB com plataformas (pouso varrido, sem atravessar
  caindo rápido), plataformas móveis que carregam, barras giratórias e pêndulos que
  empurram, trampolins, checkpoints e respawn.
- **Desempenho:** materiais/texturas com cache, nuvens/ilhas/árvores instanciadas,
  partículas em pool, passo de física fixo 1/60 e qualidade adaptativa por FPS.

## ✅ Testes

```bash
node tests/test-jump.mjs        # pulo: toque rápido, buffer, coyote, pouso
node tests/test-multiplayer.js  # servidor, salas, sincronização, reconexão
node tests/test-visual.mjs      # qualidade adaptativa, partículas, pódio
```

## ⚠️ Limitações honestas

- FPS real em cada aparelho **só se confirma testando nele** (HUD mostra FPS).
- No GitHub Pages só há modo solo (bots); multiplayer exige o servidor Node
  local/Wi-Fi ou hospedado.
- A física roda no cliente (servidor valida velocidade/limites e classifica);
  não é anti-cheat profissional.
- Bots são simples (seguem rota); servem para treino/preencher, sempre rotulados.
- Pausa só no solo; no multiplayer a partida continua.
