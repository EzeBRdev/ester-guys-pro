// Ester Guys Pro v3 — física pura (sem Three.js, sem DOM): dá para testar
// em Node igualzinho ao navegador. O pulo NÃO depende mais de "segurar":
// o toque/clique/espaço chama queueJump() no instante em que aperta e o
// pedido fica guardado (buffer) até a física consumir — toque rápido,
// pointerup antes do próximo frame ou dedo escorregando não perdem o pulo.

export const GRAV = -26, SPEED = 8.2, JUMP = 10.8;
export const COYOTE_TIME = 0.14;   // graça depois de sair da borda
export const BUFFER_TIME = 0.18;   // pedido de pulo guardado
export const BOUNCE = 15.5;

// Chamado no evento de apertar (pointerdown/touchstart/tecla), não por frame.
export function queueJump(a) { a.jumpBuf = BUFFER_TIME; }

export function makeBody(x = 0, y = 2, z = 4) {
  return {
    pos: { x, y, z }, vel: { x: 0, y: 0, z: 0 },
    ground: false, coyote: 0, jumpBuf: 0, standing: null,
    checkpoint: null, rot: Math.PI, anim: 'idle', progress: 0,
  };
}

// Um passo de física. input: {x,z} direção no mundo (-1..1), jump = segurado
// (bots/teclado). world: {platforms, killY, spawn, finish}.
// hooks opcionais: onJump(a), onLand(a), onBounce(a), onFall(a).
export function stepBody(a, dt, input, world, hooks = {}) {
  const accel = a.ground ? 42 : 17;
  const k = Math.min(1, accel * dt / SPEED * 2.2);
  a.vel.x += (input.x * SPEED - a.vel.x) * k;
  a.vel.z += (input.z * SPEED - a.vel.z) * k;

  if (input.jump) a.jumpBuf = Math.max(a.jumpBuf, BUFFER_TIME);
  else a.jumpBuf = Math.max(0, a.jumpBuf - dt);
  a.coyote = a.ground ? COYOTE_TIME : Math.max(0, a.coyote - dt);

  if (a.jumpBuf > 0 && a.coyote > 0) {
    a.vel.y = JUMP; a.ground = false; a.coyote = 0; a.jumpBuf = 0;
    if (hooks.onJump) hooks.onJump(a);
  }

  a.vel.y = Math.max(a.vel.y + GRAV * dt, -30);
  const prevY = a.pos.y;
  a.pos.x += a.vel.x * dt; a.pos.z += a.vel.z * dt; a.pos.y += a.vel.y * dt;

  const wasGround = a.ground;
  a.ground = false; let standing = null;
  for (const p of world.platforms) {
    if (p.type === 'decor' || p.disabled) continue;
    const hw = p.w / 2 + 0.32, hd = p.d / 2 + 0.32;
    if (Math.abs(a.pos.x - p.x) > hw || Math.abs(a.pos.z - p.z) > hd) continue;
    const top = p.y;
    // Pouso varrido: cruzou o topo neste passo (não atravessa caindo rápido)
    // ou já estava apoiado e continua sobre a plataforma.
    const crossed = prevY >= top - 0.02 && a.pos.y <= top;
    const resting = wasGround && Math.abs(prevY - top) < 0.3 && a.pos.y <= top + 0.02;
    if (a.vel.y <= 0.5 && (crossed || resting)) {
      a.pos.y = top;
      if (p.type === 'bounce') {
        a.vel.y = BOUNCE; a.ground = false;
        if (hooks.onBounce) hooks.onBounce(a);
      } else { a.vel.y = 0; a.ground = true; standing = p; }
    } else if (a.pos.y < top - 0.25 && a.pos.y > top - p.h - 1.1 && prevY < top - 0.25) {
      const dx = a.pos.x - p.x, dz = a.pos.z - p.z;
      if (Math.abs(dx) / (p.w / 2) > Math.abs(dz) / (p.d / 2))
        a.pos.x = p.x + Math.sign(dx || 1) * hw;
      else a.pos.z = p.z + Math.sign(dz || 1) * hd;
    }
  }
  if (!wasGround && a.ground && hooks.onLand) hooks.onLand(a);
  a.standing = standing;
  if (standing && standing.w >= 5 && Math.random() < 0.02)
    a.checkpoint = { x: a.pos.x, y: a.pos.y + 0.2, z: a.pos.z };

  const hSpeed = Math.hypot(a.vel.x, a.vel.z);
  if (hSpeed > 0.6) a.rot = Math.atan2(a.vel.x, a.vel.z);
  a.anim = !a.ground ? (a.vel.y > 1.5 ? 'jump' : 'fall')
    : (hSpeed > 0.8 ? 'run' : 'idle');
  if (world.finish)
    a.progress = Math.max(0, Math.min(1,
      (world.spawn.z - a.pos.z) / (world.spawn.z - world.finish.z)));
  if (a.pos.y < world.killY && hooks.onFall) hooks.onFall(a);
  return a;
}

// Escala/opacidade do nome flutuante por distância da câmera:
// perto = legível mas pequeno; longe ou atrás = some. Nunca gigante.
export function nameLabelStyle(dist, behind = false) {
  if (behind || !Number.isFinite(dist) || dist > 34)
    return { visible: false, scale: 0, opacity: 0 };
  const t = Math.max(0, Math.min(1, (dist - 6) / 28)); // 6m..34m
  return {
    visible: true,
    scale: 1.15 + t * 0.85,          // cresce pouco p/ compensar, teto 2.0
    opacity: dist < 26 ? 1 : 1 - (dist - 26) / 8,
  };
}
