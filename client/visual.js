// Ester Guys Pro v3 — camada visual (Three.js via parâmetro, sem import:
// assim dá para testar a lógica pura em Node e usar no navegador igual).
// v3 pesada e bonita no tier alto (sombras suaves, PBR, texturas procedurais,
// céu com sol, decoração densa) e qualidade adaptativa que desce sozinha
// antes de cair dos 30 FPS.

// v3: tier alto é pesado e bonito de propósito (o A07 fez 61 FPS na v2);
// se o FPS cair, a qualidade adaptativa desce sozinha antes dos 30.
// 4 degraus p/ a queda ser suave (não despencar do bonito pro sem-sombra):
// config Leve=teto 0, Normal=teto 2, Alta=teto 3.
export const TIERS = [
  { name: 'leve',        pixelRatio: 0.85, particles: 0.4,  clouds: 20, islands: 8,  confetti: 100, shadow: 0,    decor: 0.5 },
  { name: 'normal-baixo',pixelRatio: 1.0,  particles: 0.6,  clouds: 28, islands: 12, confetti: 140, shadow: 512,  decor: 0.75 },
  { name: 'normal',      pixelRatio: 1.35, particles: 0.75, clouds: 36, islands: 15, confetti: 180, shadow: 1024, decor: 1 },
  { name: 'alta',        pixelRatio: 1.9,  particles: 1.0,  clouds: 52, islands: 24, confetti: 280, shadow: 2048, decor: 1.6 },
];

// Qualidade adaptativa com histerese (consenso Codex+Qwen): desce rápido se
// o FPS cai, sobe devagar só com folga, 1 nível por vez, espera entre trocas.
export function createAdaptiveQuality({ startTier = 1, maxTier = TIERS.length - 1, onApply = () => {} } = {}) {
  const cap = Math.max(0, Math.min(TIERS.length - 1, maxTier));
  let tier = Math.max(0, Math.min(cap, startTier));
  let fpsEMA = 60, samples = 0, lastChange = 0, checkAt = 0;
  onApply(TIERS[tier], tier);
  return {
    get tier() { return tier; },
    get fps() { return fpsEMA; },
    // dtMs: duração do frame; nowMs: relógio monotônico (performance.now)
    step(dtMs, nowMs) {
      if (dtMs > 0 && dtMs < 250) { fpsEMA += (1000 / dtMs - fpsEMA) * 0.08; samples++; }
      if (nowMs < checkAt) return tier;
      checkAt = nowMs + 1000;
      if (samples >= 24 && nowMs - lastChange > 2500) {
        let next = tier;
        if (fpsEMA < 38 && next > 0) next--;        // desce cedo: meta nunca <30
        else if (fpsEMA > 56 && next < cap) next++; // sobe só com folga real
        if (next !== tier) { tier = next; lastChange = nowMs; onApply(TIERS[tier], tier); }
        samples = 0;
      }
      return tier;
    },
  };
}

// Pool de partículas reutilizável: zero alocação por frame depois de criado.
// Usado para poeira do pulo/aterrissagem, brilho da chegada e confete.
export class ParticlePool {
  constructor(max = 300) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);      // segundos restantes (0 = morta)
    this.maxLife = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.cursor = 0;
    for (let i = 0; i < max; i++) this.pos[i * 3 + 1] = -999;
  }
  spawn(x, y, z, { count = 10, color = [1, 1, 1], speed = 2.4, up = 2.2,
                    life = 0.7, gravity = -6, spread = 0.25, rng = Math.random } = {}) {
    for (let n = 0; n < count; n++) {
      const i = this.cursor; this.cursor = (this.cursor + 1) % this.max;
      const a = rng() * Math.PI * 2, r = rng() * speed;
      this.pos.set([x + (rng() - 0.5) * spread, y, z + (rng() - 0.5) * spread], i * 3);
      this.vel.set([Math.cos(a) * r, up * (0.5 + rng() * 0.8), Math.sin(a) * r], i * 3);
      const c = Array.isArray(color[0]) ? color[(rng() * color.length) | 0] : color;
      this.col.set(c, i * 3);
      this.life[i] = this.maxLife[i] = life * (0.6 + rng() * 0.7);
      this.grav[i] = gravity;
    }
  }
  update(dt) {
    let alive = 0;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -999; continue; }
      alive++;
      this.vel[i * 3 + 1] += this.grav[i] * dt;
      this.pos[i * 3]     += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    return alive;
  }
  get aliveCount() { let n = 0; for (let i = 0; i < this.max; i++) if (this.life[i] > 0) n++; return n; }
}

export const CONFETTI_COLORS = [
  [1, 0.36, 0.56], [1, 0.72, 0.01], [0.02, 0.84, 0.63],
  [0.26, 0.38, 0.93], [0.61, 0.36, 0.9], [0, 0.73, 0.98],
];

// ---------- Three.js (recebe a lib pronta) ----------

// Céu degradê em 3 faixas + sol com brilho: 1 draw call, shader mínimo.
export function makeSky(THREE, top = 0x1f6fe0, mid = 0x7ec8f7, bottom = 0xffe9d6) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(top) },
      mid: { value: new THREE.Color(mid) },
      bottom: { value: new THREE.Color(bottom) },
      sunDir: { value: new THREE.Vector3(0.45, 0.62, 0.35).normalize() },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: [
      'uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; uniform vec3 sunDir; varying vec3 vP;',
      'void main(){ vec3 d=normalize(vP); float h=d.y;',
      ' vec3 c = h>0.10 ? mix(mid,top,smoothstep(0.10,0.62,h)) : mix(bottom,mid,smoothstep(-0.28,0.10,h));',
      ' float s=max(dot(d,sunDir),0.0);',
      ' c += vec3(1.0,0.85,0.55)*pow(s,220.0)*1.6;  // disco do sol',
      ' c += vec3(1.0,0.75,0.45)*pow(s,8.0)*0.28;   // halo quente',
      ' gl_FragColor=vec4(c,1.0); }',
    ].join('\n'),
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(240, 20, 12), mat);
  sky.frustumCulled = false;
  return sky;
}

// Nuvens fofas + ilhas flutuantes: 3 InstancedMesh no total (3 draw calls),
// dezenas de instâncias — bem abaixo do teto que travaria um A07.
export function makeCloudsAndIslands(THREE, { clouds = 28, islands = 11, seed = 7 } = {}) {
  let s = seed || 1;
  const rng = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const group = new THREE.Group();
  const dummy = new THREE.Object3D();

  const cloudMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 10, 8),
    new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 }),
    clouds * 3); // 3 bolas por nuvem
  let ci = 0;
  for (let i = 0; i < clouds; i++) {
    const cx = (rng() - 0.5) * 220, cy = 24 + rng() * 22, cz = 30 - rng() * 260;
    for (let b = 0; b < 3; b++) {
      dummy.position.set(cx + (b - 1) * 2.6, cy + (b === 1 ? 0.7 : 0), cz + (rng() - 0.5) * 2);
      dummy.scale.set(3.2 + rng() * 2.6, 1.3 + rng() * 0.7, 2.2 + rng() * 1.4);
      dummy.rotation.set(0, rng() * 3, 0);
      dummy.updateMatrix();
      cloudMesh.setMatrixAt(ci++, dummy.matrix);
    }
  }
  cloudMesh.instanceMatrix.needsUpdate = true;
  group.add(cloudMesh);

  const islandTop = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1, 0.85, 0.55, 9),
    new THREE.MeshStandardMaterial({ color: 0x53d769, roughness: 0.75, metalness: 0 }),
    islands);
  const islandBase = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.9, 2.6, 9),
    new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.95, metalness: 0, flatShading: true }),
    islands);
  const islandPos = [];
  for (let i = 0; i < islands; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (24 + rng() * 48), y = 3 + rng() * 17, z = 16 - rng() * 220;
    const r = 2.6 + rng() * 3.8;
    islandPos.push({ x, y, z, r });
    dummy.rotation.set(0, rng() * 3, 0);
    dummy.position.set(x, y, z); dummy.scale.set(r, 1, r); dummy.updateMatrix();
    islandTop.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, y - 1.55, z); dummy.scale.set(r, 1 + rng() * 0.6, r);
    dummy.rotation.set(Math.PI, rng() * 3, 0); dummy.updateMatrix();
    islandBase.setMatrixAt(i, dummy.matrix);
  }
  islandTop.instanceMatrix.needsUpdate = true;
  islandBase.instanceMatrix.needsUpdate = true;
  group.add(islandTop, islandBase);
  // Árvores nas ilhas (2 InstancedMesh: troncos + copas) — decoração densa barata
  const trees = islands * 2;
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.14, 0.2, 1.1, 6),
    new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.95 }), trees);
  const crowns = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.95, 2.1, 8),
    new THREE.MeshStandardMaterial({ color: 0x2f9e44, roughness: 0.85, flatShading: true }), trees);
  let ti = 0;
  for (const isl of islandPos) for (let t = 0; t < 2; t++) {
    const a = rng() * Math.PI * 2, d = isl.r * (0.25 + rng() * 0.45);
    const tx = isl.x + Math.cos(a) * d, tz = isl.z + Math.sin(a) * d, s = 0.8 + rng() * 0.9;
    dummy.rotation.set(0, rng() * 3, 0);
    dummy.position.set(tx, isl.y + 0.55 * s, tz); dummy.scale.set(s, s, s); dummy.updateMatrix();
    trunks.setMatrixAt(ti, dummy.matrix);
    dummy.position.set(tx, isl.y + (1.1 + 1.0) * s, tz); dummy.updateMatrix();
    crowns.setMatrixAt(ti, dummy.matrix);
    ti++;
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  group.add(trunks, crowns);
  return group;
}

// Material físico leve com brilho especular suave, com cache por cor
// (poucos materiais = poucos programas de shader = leve no A07).
const matCache = new Map();
export function glossyMat(THREE, color, roughness = 0.42) {
  const key = color + '|' + roughness;
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({
      color, roughness, metalness: 0.02,
    }));
  }
  return matCache.get(key);
}

// Luz v3: hemisfério + sol quente COM sombra suave (câmera de sombra
// apertada seguindo o jogador = mapa pequeno rende sombra nítida) +
// preenchimento frio. O tamanho do mapa quem manda é o tier de qualidade.
export function makeLights(THREE) {
  const g = new THREE.Group();
  g.add(new THREE.HemisphereLight(0xcfe8ff, 0x6fae4e, 0.85));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.1);
  sun.position.set(18, 30, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 90 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.camera.updateProjectionMatrix();
  g.add(sun); g.add(sun.target);
  const fill = new THREE.DirectionalLight(0xbcd7ff, 0.4);
  fill.position.set(-26, 18, -20);
  g.add(fill);
  g.userData.sun = sun;
  return g;
}

// Texturas procedurais (canvas, geradas 1x): grama, areia, pedra, madeira e
// "confete" colorido p/ plataformas. Tileáveis (ruído replicado nas bordas).
const texCache = new Map();
export function proceduralTexture(THREE, kind) {
  if (texCache.has(kind)) return texCache.get(kind);
  if (typeof document === 'undefined') return null;
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d');
  let seed = kind.length * 977 + 13;
  const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const base = { grama: '#58b84c', areia: '#f2dd9b', pedra: '#9aa3ad', madeira: '#a9743f', confete: '#ffffff', agua: '#1e9bd8', lava: '#e64a19' }[kind] || '#ffffff';
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  const dot = (px, py, r, col) => {
    x.fillStyle = col;
    for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) {
      x.beginPath(); x.arc(px + ox, py + oy, r, 0, 7); x.fill();
    }
  };
  if (kind === 'madeira') {
    for (let i = 0; i < 6; i++) {
      x.fillStyle = i % 2 ? 'rgba(0,0,0,.13)' : 'rgba(255,255,255,.08)';
      x.fillRect(0, i * S / 6, S, S / 6);
      x.fillStyle = 'rgba(60,35,10,.55)'; x.fillRect(0, i * S / 6, S, 3);
    }
    for (let i = 0; i < 260; i++) dot(rng() * S, rng() * S, 1 + rng() * 2, 'rgba(70,42,14,.35)');
  } else if (kind === 'confete') {
    const cols = ['#ffd9e8', '#ffe9b8', '#c9f5df', '#d3e4ff', '#ead9ff'];
    for (let i = 0; i < 340; i++) dot(rng() * S, rng() * S, 2 + rng() * 5, cols[(rng() * cols.length) | 0]);
  } else if (kind === 'agua' || kind === 'lava') {
    for (let i = 0; i < 90; i++) {
      x.strokeStyle = kind === 'agua' ? 'rgba(255,255,255,.35)' : 'rgba(255,190,60,.8)';
      x.lineWidth = 2 + rng() * 3; x.beginPath();
      const px = rng() * S, py = rng() * S;
      x.moveTo(px, py); x.quadraticCurveTo(px + 18, py - 6, px + 38, py); x.stroke();
    }
    for (let i = 0; i < 200; i++) dot(rng() * S, rng() * S, 1 + rng() * 3, 'rgba(255,255,255,.18)');
  } else {
    const shades = {
      grama: ['rgba(30,110,35,.5)', 'rgba(140,230,110,.55)', 'rgba(255,255,180,.35)'],
      areia: ['rgba(190,150,70,.4)', 'rgba(255,250,220,.6)'],
      pedra: ['rgba(70,80,95,.45)', 'rgba(220,230,240,.4)'],
    }[kind] || ['rgba(0,0,0,.15)'];
    for (let i = 0; i < 900; i++) dot(rng() * S, rng() * S, 1 + rng() * 3.2, shades[(rng() * shades.length) | 0]);
    if (kind === 'pedra') {
      x.strokeStyle = 'rgba(60,70,85,.5)'; x.lineWidth = 3;
      for (let i = 0; i <= 4; i++) {
        x.beginPath(); x.moveTo(0, i * S / 4); x.lineTo(S, i * S / 4); x.stroke();
        x.beginPath(); x.moveTo(i * S / 4, 0); x.lineTo(i * S / 4, S); x.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  texCache.set(kind, tex);
  return tex;
}

// Material PBR leve com textura procedural + cor (cache por combinação).
const pbrCache = new Map();
export function texturedMat(THREE, color, kind, roughness = 0.72, repeat = 1) {
  const key = color + '|' + kind + '|' + roughness + '|' + repeat;
  if (!pbrCache.has(key)) {
    let map = kind ? proceduralTexture(THREE, kind) : null;
    if (map && repeat !== 1) { map = map.clone(); map.repeat.set(repeat, repeat); map.needsUpdate = true; }
    pbrCache.set(key, new THREE.MeshStandardMaterial({
      color, map: map || undefined, roughness, metalness: 0.03,
    }));
  }
  return pbrCache.get(key);
}

// Pontos de partículas ligados ao pool (1 draw call).
export function makeParticlePoints(THREE, pool, size = 0.22) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pool.pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(pool.col, 3));
  const mat = new THREE.PointsMaterial({
    size, vertexColors: true, transparent: true, opacity: 0.95,
    depthWrite: false, sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return {
    points,
    sync() {
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    },
  };
}

// Pódio de vitória (HTML puro, escapado) — 1º no meio e mais alto.
export function podiumHTML(ranking, escapeHtml) {
  const medal = ['🥇', '🥈', '🥉'];
  const order = [1, 0, 2]; // prata, ouro, bronze
  const cells = order.filter(i => ranking[i]).map(i => {
    const a = ranking[i];
    return '<div class="podium-step p' + (i + 1) + '"><div class="podium-medal">' + medal[i] +
      '</div><div class="podium-name">' + escapeHtml(a.name) + '</div>' +
      '<div class="podium-block">' + (i + 1) + 'º</div></div>';
  }).join('');
  return '<div class="podium">' + cells + '</div>';
}
