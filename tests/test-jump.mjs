// Teste do pulo (v3) + nomes flutuantes: node tests/test-jump.mjs
// Simula a MESMA física do jogo (client/physics.js), sem navegador.
import { makeBody, stepBody, queueJump, nameLabelStyle, JUMP, GRAV } from '../client/physics.js';
let pass = 0, fail = 0;
const ok = (name, cond) => { console.log((cond ? 'PASS' : 'FAIL') + ' ' + name); cond ? pass++ : fail++; };
const H = 1 / 60;
const world = {
  platforms: [{ x: 0, y: 0, z: 0, w: 14, d: 14, h: 1, type: 'solid' }],
  killY: -8, spawn: { x: 0, y: 2, z: 4 }, finish: { x: 0, y: 1, z: -40 },
};
const idle = { x: 0, z: 0, jump: false };
function settle(a, n = 90) { for (let i = 0; i < n; i++) stepBody(a, H, idle, world); }

// 1) parado no chão + toque (queueJump) = pula de verdade e sobe alto
{
  const a = makeBody(0, 0.5, 0); settle(a);
  ok('pousa e fica no chão', a.ground && Math.abs(a.pos.y) < 0.01);
  queueJump(a); // toque rápido: aperta e solta antes do frame
  let apex = 0, leftGround = false;
  for (let i = 0; i < 90; i++) { stepBody(a, H, idle, world); apex = Math.max(apex, a.pos.y); if (!a.ground) leftGround = true; }
  ok('toque rápido faz pular (sai do chão)', leftGround);
  ok('altura do pulo > 1,7m (apex ' + apex.toFixed(2) + 'm)', apex > 1.7);
  ok('volta e pousa no chão', a.ground && Math.abs(a.pos.y) < 0.01);
}
// 2) sem apertar, não pula sozinho
{
  const a = makeBody(0, 0.5, 0); settle(a);
  let apex = 0;
  for (let i = 0; i < 60; i++) { stepBody(a, H, idle, world); apex = Math.max(apex, a.pos.y); }
  ok('sem apertar não pula', apex < 0.05 && a.ground);
}
// 3) buffer: apertar um pouco ANTES de pousar pula ao tocar o chão
{
  const a = makeBody(0, 2.2, 0); a.vel.y = -6;
  let pressed = false, jumped = false;
  for (let i = 0; i < 90; i++) {
    if (!pressed && a.pos.y < 0.55 && a.vel.y < 0) { queueJump(a); pressed = true; }
    stepBody(a, H, idle, world, { onJump: () => { jumped = true; } });
  }
  ok('buffer: apertar antes de pousar pula', pressed && jumped);
}
// 4) coyote: apertar logo depois de sair da borda ainda pula
{
  const a = makeBody(6.8, 0.5, 0); settle(a);
  const run = { x: 1, z: 0, jump: false };
  let jumped = false, framesOff = 0;
  for (let i = 0; i < 120 && !jumped; i++) {
    if (!a.ground) { framesOff++; if (framesOff === 4) queueJump(a); } // ~66ms após a borda
    stepBody(a, H, run, world, { onJump: () => { jumped = true; } });
  }
  ok('coyote: pulo logo após a borda funciona', jumped);
}
// 5) segurar (teclado/bot) também pula; queda rápida não atravessa o chão
{
  const a = makeBody(0, 0.5, 0); settle(a);
  stepBody(a, H, { x: 0, z: 0, jump: true }, world);
  ok('segurar espaço/bot pula', !a.ground && a.vel.y > 5);
  const b = makeBody(0, 6, 0); b.vel.y = -29; // queda quase terminal
  for (let i = 0; i < 30; i++) stepBody(b, H, idle, world);
  ok('queda rápida pousa sem atravessar', b.ground && Math.abs(b.pos.y) < 0.01);
}
// 6) nomes flutuantes: pequenos de perto, somem longe/atrás
{
  const near = nameLabelStyle(4), mid = nameLabelStyle(18), far = nameLabelStyle(40), back = nameLabelStyle(8, true);
  ok('nome perto é pequeno (escala <=1.2)', near.visible && near.scale <= 1.2);
  ok('nome longe some', !far.visible && !back.visible);
  ok('nome no meio tem teto de escala', mid.visible && mid.scale <= 2.0);
}
console.log(`\n${pass} PASS, ${fail} FAIL  (JUMP=${JUMP} GRAV=${GRAV})`);
process.exit(fail ? 1 : 0);
