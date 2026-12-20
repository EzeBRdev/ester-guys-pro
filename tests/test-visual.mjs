// Teste da lógica pura da v2 (Node, sem dependências): node test-visual.mjs
import { createAdaptiveQuality, ParticlePool, podiumHTML, TIERS } from '../client/visual.js';
let pass = 0, fail = 0;
const ok = (name, cond) => { console.log((cond ? 'PASS' : 'FAIL') + ' ' + name); cond ? pass++ : fail++; };

// Qualidade adaptativa: FPS baixo persistente desce de nível
{
  const applied = [];
  const q = createAdaptiveQuality({ startTier: 2, onApply: t => applied.push(t.name) });
  let now = 0;
  for (let i = 0; i < 600; i++) { now += 40; q.step(40, now); } // ~25 FPS
  ok('fps baixo desce tier', q.tier < 2);
  ok('onApply chamado na troca', applied.length >= 2);
}
// FPS alto sobe, mas sem oscilar a cada segundo (histerese)
{
  const q = createAdaptiveQuality({ startTier: 0, onApply: () => {} });
  let now = 0, changes = 0, prev = q.tier;
  for (let i = 0; i < 900; i++) { now += 16; q.step(16, now); if (q.tier !== prev) { changes++; prev = q.tier; } }
  ok('fps alto sobe tier', q.tier === TIERS.length - 1);
  ok('sem oscilação (<=1 troca por tier)', changes <= TIERS.length - 1);
}
// Frame absurdo (aba travada) não derruba a qualidade
{
  const q = createAdaptiveQuality({ startTier: 1, onApply: () => {} });
  q.step(5000, 1000); q.step(5000, 2000);
  ok('frame gigante ignorado', q.tier === 1);
}
// Pool de partículas: nasce, vive, morre e recicla sem crescer
{
  const pool = new ParticlePool(120);
  pool.spawn(0, 1, 0, { count: 50, life: 0.5 });
  ok('spawn cria vivas', pool.aliveCount === 50);
  let alive = 0;
  for (let t = 0; t < 40; t++) alive = pool.update(1 / 30);
  ok('partículas morrem e somem', alive === 0 && pool.aliveCount === 0);
  pool.spawn(0, 1, 0, { count: 500, life: 1 });
  ok('pool nunca passa do teto', pool.aliveCount <= 120);
  ok('posições finitas', pool.pos.every(Number.isFinite));
}
// Pódio escapa nome e põe ouro no meio
{
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = podiumHTML([{ name: '<b>Ana</b>' }, { name: 'Bot • Luna' }, { name: 'Theo' }], esc);
  ok('pódio escapa HTML', !html.includes('<b>Ana</b>') && html.includes('&lt;b&gt;'));
  ok('pódio tem 3 degraus', (html.match(/podium-step/g) || []).length === 3);
  ok('ouro no centro', html.indexOf('p2') < html.indexOf('p1') && html.indexOf('p1') < html.indexOf('p3'));
}
console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
