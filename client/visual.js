// Ester Guys Pro v2 — camada visual leve (Three.js via parâmetro, sem import:
// assim dá para testar a lógica pura em Node e usar no navegador igual).
// Meta: máximo visual sem travar celular fraco (30-60 FPS). Sem realismo
// fotográfico pesado: céu degradê, nuvens/ilhas instanciadas, luz suave,
// partículas com pool reutilizável e qualidade adaptativa por FPS.

export const TIERS = [
  { name: 'leve',   pixelRatio: 0.75, particles: 0.35, clouds: 18, islands: 7,  confetti: 90 },
  { name: 'normal', pixelRatio: 1.0,  particles: 0.65, clouds: 28, islands: 11, confetti: 160 },
  { name: 'alta',   pixelRatio: 1.25, particles: 1.0,  clouds: 40, islands: 16, confetti: 240 },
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
      if (samples >= 30 && nowMs - lastChange > 3000) {
        let next = tier;
        if (fpsEMA < 34 && next > 0) next--;
        else if (fpsEMA > 54 && next < cap) next++;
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

// Céu degradê em 3 faixas: 1 draw call, shader mínimo, sem textura.
export function makeSky(THREE, top = 0x2e7fe8, mid = 0x87ceeb, bottom = 0xffe3f1) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(top) },
      mid: { value: new THREE.Color(mid) },
      bottom: { value: new THREE.Color(bottom) },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: [
      'uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vP;',
      'void main(){ float h=normalize(vP).y;',
      ' vec3 c = h>0.12 ? mix(mid,top,smoothstep(0.12,0.65,h)) : mix(bottom,mid,smoothstep(-0.25,0.12,h));',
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
  for (let i = 0; i < islands; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (26 + rng() * 46), y = 4 + rng() * 16, z = 16 - rng() * 210;
    const r = 2.6 + rng() * 3.6;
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

// Luz caprichada e barata: hemisfério (céu/chão) + direcional quente +
// preenchimento frio fraco do lado oposto. Sem sombras reais (blob continua).
export function makeLights(THREE) {
  const g = new THREE.Group();
  g.add(new THREE.HemisphereLight(0xcfe8ff, 0x7ec850, 0.95));
  const sun = new THREE.DirectionalLight(0xfff2d9, 1.55);
  sun.position.set(24, 42, 14);
  g.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd7ff, 0.35);
  fill.position.set(-26, 18, -20);
  g.add(fill);
  return g;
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
