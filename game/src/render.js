// Embervale — rendering: every pixel of the island, the survivor, the wolves and
// the HUD is drawn here with plain canvas calls. No image assets exist. The
// renderer reads the world, player and wolves and never mutates them.
import { WORLD, TIME, PLAYER, WOLF, STRUCTURE } from './config.js';
import { ITEMS, HOTBAR } from './items.js';
import { RECIPES, craftBlockReason } from './crafting.js';
import { isNight, darkness, timeLabel, clockLabel, nearestCampfire } from './world.js';
import { hasTorch } from './player.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const TREE_GREEN = ['#2e5d33', '#356b3a', '#2a5230'];
const TREE_DARK = '#1e4023';

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// --- ground ---
function drawGround(ctx, cam, world, t) {
  const { x: cx, y: cy, w, h } = cam;
  ctx.fillStyle = '#4a7a3f';
  ctx.fillRect(cx - 40, cy - 40, w + 80, h + 80);
  // Mown grass mottling, seeded per tile so it never shimmers.
  const tile = 90;
  const x0 = Math.floor((cx - 40) / tile) * tile;
  const y0 = Math.floor((cy - 40) / tile) * tile;
  for (let gx = x0; gx < cx + w + 40; gx += tile) {
    for (let gy = y0; gy < cy + h + 40; gy += tile) {
      const s = Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453;
      const f = s - Math.floor(s);
      if (f < 0.35) {
        ctx.fillStyle = f < 0.18 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,220,0.04)';
        ctx.fillRect(gx, gy, tile, tile);
      }
    }
  }
  // Sand rim around the island edge.
  ctx.strokeStyle = '#c9b078';
  ctx.lineWidth = 26;
  ctx.strokeRect(13, 13, WORLD.width - 26, WORLD.height - 26);
  ctx.strokeStyle = 'rgba(90,140,180,0.55)';
  ctx.lineWidth = 6;
  ctx.strokeRect(26, 26, WORLD.width - 52, WORLD.height - 52);
  // The pond.
  ellipse(ctx, WORLD.pond.x, WORLD.pond.y, WORLD.pond.rx, WORLD.pond.ry, '#3f6f8e');
  ellipse(ctx, WORLD.pond.x, WORLD.pond.y, WORLD.pond.rx - 14, WORLD.pond.ry - 10, '#4d82a3');
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(WORLD.pond.x - 40, WORLD.pond.y - 20, 70, 18, -0.3, 0, Math.PI * 2);
  ctx.stroke();
  // Flowers and grass tufts.
  for (const f of world.flowers) {
    if (f.x < cx - 20 || f.x > cx + w + 20 || f.y < cy - 20 || f.y > cy + h + 20) continue;
    circle(ctx, f.x, f.y, 4, f.color);
    circle(ctx, f.x, f.y - 2, 2, '#fff8d0');
  }
  for (const g of world.grass) {
    if (g.x < cx - 20 || g.x > cx + w + 20 || g.y < cy - 20 || g.y > cy + h + 20) continue;
    const sway = Math.sin(t * 1.4 + g.sway) * 2;
    ctx.strokeStyle = '#5d8a44';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x - 3 + sway, g.y - 10 * g.size);
    ctx.moveTo(g.x + 3, g.y);
    ctx.lineTo(g.x + 5 + sway, g.y - 12 * g.size);
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x + sway, g.y - 13 * g.size);
    ctx.stroke();
  }
}

// --- nature ---
function drawTree(ctx, tree, t) {
  const sway = Math.sin(t * 0.9 + tree.sway) * 1.5;
  const s = tree.size;
  ctx.fillStyle = '#5d3a17';
  ctx.fillRect(tree.x - 4 * s, tree.y - 6 * s, 8 * s, 16 * s);
  const green = TREE_GREEN[Math.abs(Math.floor(tree.tint)) % 3];
  ctx.fillStyle = tree.hp < tree.maxHp ? '#3d6b38' : green;
  ctx.beginPath();
  ctx.moveTo(tree.x + sway - 26 * s, tree.y - 4 * s);
  ctx.lineTo(tree.x + sway, tree.y - 52 * s);
  ctx.lineTo(tree.x + sway + 26 * s, tree.y - 4 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = TREE_DARK;
  ctx.beginPath();
  ctx.moveTo(tree.x + sway - 18 * s, tree.y - 26 * s);
  ctx.lineTo(tree.x + sway, tree.y - 62 * s);
  ctx.lineTo(tree.x + sway + 18 * s, tree.y - 26 * s);
  ctx.closePath();
  ctx.fill();
  // Damage cracks on a half-chopped tree.
  if (tree.hp < tree.maxHp) {
    ctx.strokeStyle = '#2a1c08';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tree.x - 4 * s, tree.y - 4 * s);
    ctx.lineTo(tree.x + 3 * s, tree.y + 6 * s);
    ctx.stroke();
  }
}

function drawRock(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.rot);
  ctx.fillStyle = '#8d929b';
  ctx.beginPath();
  ctx.moveTo(-20 * rock.size, 8 * rock.size);
  ctx.lineTo(-12 * rock.size, -14 * rock.size);
  ctx.lineTo(10 * rock.size, -16 * rock.size);
  ctx.lineTo(22 * rock.size, 4 * rock.size);
  ctx.lineTo(12 * rock.size, 14 * rock.size);
  ctx.lineTo(-10 * rock.size, 14 * rock.size);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9adb6';
  ctx.beginPath();
  ctx.moveTo(-12 * rock.size, -14 * rock.size);
  ctx.lineTo(10 * rock.size, -16 * rock.size);
  ctx.lineTo(4 * rock.size, -2 * rock.size);
  ctx.closePath();
  ctx.fill();
  if (rock.hp < rock.maxHp) {
    ctx.strokeStyle = '#4a4d52';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(4, 6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBush(ctx, bush) {
  circle(ctx, bush.x - 10, bush.y, 13 * bush.size, '#3a6b2f');
  circle(ctx, bush.x + 10, bush.y, 13 * bush.size, '#2f5c28');
  circle(ctx, bush.x, bush.y - 8, 14 * bush.size, '#437a35');
  if (bush.berries > 0) {
    for (let i = 0; i < bush.berries; i += 1) {
      const a = (i / 3) * Math.PI * 2 + 0.6;
      circle(ctx, bush.x + Math.cos(a) * 11, bush.y - 4 + Math.sin(a) * 7, 3.5, '#d6455a');
    }
  }
}

function drawMushroom(ctx, m) {
  if (m.picked) {
    ctx.fillStyle = '#7a6a4a';
    ctx.fillRect(m.x - 2, m.y - 6, 4, 8);
    return;
  }
  ctx.fillStyle = '#e8ddc0';
  ctx.fillRect(m.x - 2.5, m.y - 8, 5, 10);
  ctx.fillStyle = '#c98f4e';
  ctx.beginPath();
  ctx.arc(m.x, m.y - 8, 9 * m.size, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#f2e6c8';
  circle(ctx, m.x - 4, m.y - 12, 1.8, '#f2e6c8');
  circle(ctx, m.x + 3, m.y - 14, 1.5, '#f2e6c8');
}

// --- structures ---
function drawCampfire(ctx, s, t) {
  const flick = Math.sin(t * 11 + s.x) * 2 + Math.sin(t * 23 + s.y) * 1.2;
  ctx.fillStyle = '#6b6f75';
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    circle(ctx, s.x + Math.cos(a) * 14, s.y + Math.sin(a) * 8, 5, '#7d8187');
  }
  ctx.strokeStyle = '#5d3a17';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(s.x - 12, s.y + 4);
  ctx.lineTo(s.x + 12, s.y - 4);
  ctx.moveTo(s.x + 12, s.y + 4);
  ctx.lineTo(s.x - 12, s.y - 4);
  ctx.stroke();
  // Flame: three layered teardrops.
  const flame = (r, color, h) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(s.x - r, s.y - 2);
    ctx.quadraticCurveTo(s.x - r * 0.7, s.y - h * 0.7, s.x + flick * 0.4, s.y - h);
    ctx.quadraticCurveTo(s.x + r * 0.7, s.y - h * 0.7, s.x + r, s.y - 2);
    ctx.closePath();
    ctx.fill();
  };
  flame(14, '#e86a1e', 34 + flick);
  flame(9, '#f2a541', 25 + flick * 0.7);
  flame(5, '#ffe08a', 16 + flick * 0.5);
  // Warm glow on the ground.
  const g = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, STRUCTURE.campfireLightRadius * 0.55);
  g.addColorStop(0, 'rgba(255,170,60,0.20)');
  g.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(s.x, s.y, STRUCTURE.campfireLightRadius * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

function drawSpikes(ctx, s) {
  ctx.fillStyle = '#4a2f14';
  ellipse(ctx, s.x, s.y + 4, 24, 10, '#3a2410');
  ctx.fillStyle = '#8a5a2b';
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const px = s.x + Math.cos(a) * 15;
    const py = s.y + Math.sin(a) * 8;
    ctx.beginPath();
    ctx.moveTo(px - 4, py + 6);
    ctx.lineTo(px, py - 16);
    ctx.lineTo(px + 4, py + 6);
    ctx.closePath();
    ctx.fill();
  }
}

function drawWall(ctx, s) {
  ctx.fillStyle = '#6e4520';
  roundRect(ctx, s.x - 26, s.y - 18, 52, 30, 5);
  ctx.fill();
  ctx.strokeStyle = '#4a2f14';
  ctx.lineWidth = 2;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(s.x + i * 16, s.y - 18);
    ctx.lineTo(s.x + i * 16, s.y + 12);
    ctx.stroke();
  }
}

// --- creatures ---
function drawWolf(ctx, wolf, t) {
  const bob = Math.sin(t * 9 + wolf.phase) * 1.5;
  const dir = wolf.state === 'flee' ? -1 : 1;
  ctx.save();
  ctx.translate(wolf.x, wolf.y + bob * 0.3);
  // Body, head, ears, tail — a pale blue-grey wolf that still reads after dark.
  // (The night lighting pass dims everything drawn before it, so the body is
  // deliberately light and the rim near-white; the glowing eyes and red halo
  // are re-drawn after the darkness in drawNightGlows.)
  ctx.fillStyle = '#9aa2b8';
  ellipse(ctx, 0, 0, 20, 11, '#9aa2b8');
  ctx.fillStyle = '#828a9e';
  ctx.beginPath();
  ctx.moveTo(-18, -2);
  ctx.quadraticCurveTo(-32, -8, -30, 2);
  ctx.quadraticCurveTo(-24, 4, -18, 3);
  ctx.closePath();
  ctx.fill();
  const hx = dir * 20;
  circle(ctx, hx, -6, 10, '#aab2c6');
  ctx.fillStyle = '#aab2c6';
  ctx.beginPath();
  ctx.moveTo(hx - 6, -13);
  ctx.lineTo(hx - 3, -21);
  ctx.lineTo(hx, -13);
  ctx.moveTo(hx + 2, -13);
  ctx.lineTo(hx + 5, -21);
  ctx.lineTo(hx + 8, -13);
  ctx.closePath();
  ctx.fill();
  // Snout and glowing eyes.
  ctx.fillStyle = '#4a4f5c';
  ctx.beginPath();
  ctx.moveTo(hx + dir * 6, -8);
  ctx.lineTo(hx + dir * 16, -4);
  ctx.lineTo(hx + dir * 6, -1);
  ctx.closePath();
  ctx.fill();
  const eyeColor = wolf.state === 'hunt' || wolf.state === 'attack' ? '#ff5a3c' : '#ffd34d';
  circle(ctx, hx + dir * 3, -9, 10, 'rgba(255,90,60,0.7)');
  circle(ctx, hx + dir * 3, -9, 4.5, eyeColor);
  // Legs.
  ctx.strokeStyle = '#6b7288';
  ctx.lineWidth = 3.5;
  const legSwing = Math.sin(t * 10 + wolf.phase) * 4;
  ctx.beginPath();
  ctx.moveTo(-10, 6); ctx.lineTo(-10 + legSwing, 14);
  ctx.moveTo(10, 6); ctx.lineTo(10 - legSwing, 14);
  ctx.moveTo(-4, 7); ctx.lineTo(-4 - legSwing, 14);
  ctx.moveTo(4, 7); ctx.lineTo(4 + legSwing, 14);
  ctx.stroke();
  // Pale rim so the shape reads as a silhouette after dark.
  ctx.strokeStyle = 'rgba(235,240,250,0.95)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(hx, -6, 10, 0, Math.PI * 2);
  ctx.stroke();
  // Health bar when hurt.
  if (wolf.health < WOLF.maxHealth) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-18, -30, 36, 5);
    ctx.fillStyle = '#e84c3d';
    ctx.fillRect(-18, -30, 36 * (wolf.health / WOLF.maxHealth), 5);
  }
  // Howl ring.
  if (wolf.howl > 0) {
    ctx.strokeStyle = `rgba(255,90,60,${wolf.howl})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -6, 26 + (0.8 - wolf.howl) * 30, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// --- the survivor ---
function drawPlayer(ctx, player, t) {
  ctx.save();
  ctx.translate(player.x, player.y);
  if (player.hurtFlash > 0) ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 40);
  const bob = player.moving && player.rollTime <= 0 ? Math.sin(player.steps) * 1.5 : 0;
  const rolling = player.rollTime > 0;
  // Shadow.
  ellipse(ctx, 0, 14, 15, 5, 'rgba(0,0,0,0.3)');
  if (rolling) ctx.rotate(player.rollDirX >= 0 ? 0.9 : -0.9);
  // Legs.
  ctx.fillStyle = '#3a2e22';
  const leg = player.moving ? Math.sin(player.steps) * 5 : 0;
  ctx.fillRect(-8, 4 + leg * 0.3, 6, 10);
  ctx.fillRect(2, 4 - leg * 0.3, 6, 10);
  // Body: green hooded cloak.
  ctx.fillStyle = '#3f6b34';
  ctx.beginPath();
  ctx.moveTo(-11, 12);
  ctx.quadraticCurveTo(-13, -6 + bob, 0, -8 + bob);
  ctx.quadraticCurveTo(13, -6 + bob, 11, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#35592c';
  ctx.fillRect(-11, 2 + bob, 22, 4);
  // Head + hood.
  circle(ctx, 0, -14 + bob, 10, '#e8b98a');
  ctx.fillStyle = '#2e5230';
  ctx.beginPath();
  ctx.arc(0, -15 + bob, 11, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-11, -15 + bob);
  ctx.lineTo(-13, -26 + bob);
  ctx.lineTo(-4, -20 + bob);
  ctx.closePath();
  ctx.fill();
  // Face direction: eyes look toward aim.
  const ex = Math.cos(player.facing) * 2;
  const ey = Math.sin(player.facing) * 1.5;
  circle(ctx, -3.5 + ex, -14 + bob + ey, 1.6, '#1c1c1c');
  circle(ctx, 3.5 + ex, -14 + bob + ey, 1.6, '#1c1c1c');
  // Axe or hand in the aim hand.
  const hx = Math.cos(player.facing) * 16;
  const hy = Math.sin(player.facing) * 16 - 2 + bob;
  if ((player.inventory.axe || 0) > 0) {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(player.facing + (player.swingTime > 0 ? -1.2 + (0.35 - player.swingTime) * 6 : 0.5));
    ctx.strokeStyle = '#6e4520';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(12, 0);
    ctx.stroke();
    ctx.fillStyle = '#8d929b';
    ctx.beginPath();
    ctx.moveTo(12, -6);
    ctx.lineTo(20, 0);
    ctx.lineTo(12, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else {
    circle(ctx, hx, hy, 4, '#e8b98a');
  }
  // Torch flame in the off hand.
  if (hasTorch(player)) {
    const tx = -Math.cos(player.facing) * 14;
    const ty = -Math.sin(player.facing) * 14 - 2 + bob;
    ctx.strokeStyle = '#6e4520';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tx, ty + 6);
    ctx.lineTo(tx, ty - 4);
    ctx.stroke();
    const fl = Math.sin(t * 13) * 1.5;
    ctx.fillStyle = '#f2a541';
    ctx.beginPath();
    ctx.moveTo(tx - 5, ty - 4);
    ctx.quadraticCurveTo(tx, ty - 20 - fl, tx + 5, ty - 4);
    ctx.closePath();
    ctx.fill();
    circle(ctx, tx, ty - 8, 7, 'rgba(242,165,65,0.25)');
  }
  ctx.restore();
  // Swing arc flash.
  if (player.swingTime > 0) {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.facing);
    ctx.strokeStyle = `rgba(255,255,255,${player.swingTime * 2.4})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 52, -0.9, 0.9);
    ctx.stroke();
    ctx.restore();
  }
}

function drawDrops(ctx, world, t) {
  for (const d of world.drops) {
    const y = d.y + Math.sin(d.bob) * 3;
    if (d.kind === 'fiber') {
      ctx.strokeStyle = '#d8c95e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(d.x - 5, y);
      ctx.lineTo(d.x + 5, y - 6);
      ctx.moveTo(d.x - 4, y + 3);
      ctx.lineTo(d.x + 6, y - 3);
      ctx.stroke();
    } else {
      circle(ctx, d.x, y, 6, ITEMS[d.kind] ? ITEMS[d.kind].color : '#fff');
    }
  }
}

function drawMessages(ctx, world, cam) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  for (const m of world.messages) {
    ctx.globalAlpha = Math.min(1, m.ttl);
    ctx.fillStyle = m.color;
    const sx = Math.max(50, Math.min(cam.w - 50, m.x - cam.x));
    ctx.fillText(m.text, sx, m.y - cam.y - (1.6 - m.ttl) * 24);
  }
  ctx.globalAlpha = 1;
}

// --- lighting, rain, fog ---
function drawLighting(ctx, canvas, cam, world, player, pack, t) {
  const dark = darkness(world);
  if (dark <= 0.01) return;
  ctx.save();
  ctx.fillStyle = `rgba(8,10,28,${dark * 0.8})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'destination-out';
  const lights = [];
  for (const s of world.structures) {
    if (s.kind === 'campfire') lights.push({ x: s.x - cam.x, y: s.y - cam.y, r: STRUCTURE.campfireLightRadius });
  }
  if (hasTorch(player)) lights.push({ x: player.x - cam.x, y: player.y - cam.y, r: STRUCTURE.torchLightRadius });
  lights.push({ x: player.x - cam.x, y: player.y - cam.y, r: 130 });
  // A wide, weak halo so the ground just outside the firelight is dimly readable.
  lights.push({ x: player.x - cam.x, y: player.y - cam.y, r: 420, weak: true });
  for (const l of lights) {
    const g = ctx.createRadialGradient(l.x, l.y, 8, l.x, l.y, l.r);
    if (l.weak) {
      g.addColorStop(0, 'rgba(0,0,0,0.35)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.75)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Flames and glows drawn AFTER the night darkness, so firelight reads at night.
// Wolves get the same treatment: a menacing red halo and glowing eyes re-drawn
// here, so each wolf reads as a creature even far from the campfire's light.
function drawNightGlows(ctx, cam, world, player, pack, t) {
  ctx.save();
  for (const s of world.structures) {
    if (s.kind !== 'campfire') continue;
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    const flick = Math.sin(t * 11 + s.x) * 2 + Math.sin(t * 23 + s.y) * 1.2;
    const halo = ctx.createRadialGradient(sx, sy - 8, 2, sx, sy - 8, 46);
    halo.addColorStop(0, 'rgba(255,190,90,0.5)');
    halo.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sx, sy - 8, 46, 0, Math.PI * 2);
    ctx.fill();
    const flame = (r, color, h) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(sx - r, sy - 2);
      ctx.quadraticCurveTo(sx - r * 0.7, sy - h * 0.7, sx + flick * 0.4, sy - h);
      ctx.quadraticCurveTo(sx + r * 0.7, sy - h * 0.7, sx + r, sy - 2);
      ctx.closePath();
      ctx.fill();
    };
    flame(14, '#e86a1e', 34 + flick);
    flame(9, '#f2a541', 25 + flick * 0.7);
    flame(5, '#ffe9a8', 16 + flick * 0.5);
  }
  if (hasTorch(player)) {
    const tx = player.x - Math.cos(player.facing) * 14 - cam.x;
    const ty = player.y - Math.sin(player.facing) * 14 - 2 - cam.y;
    const fl = Math.sin(t * 13) * 1.5;
    ctx.fillStyle = 'rgba(242,165,65,0.3)';
    ctx.beginPath();
    ctx.arc(tx, ty - 8, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.moveTo(tx - 5, ty - 4);
    ctx.quadraticCurveTo(tx, ty - 20 - fl, tx + 5, ty - 4);
    ctx.closePath();
    ctx.fill();
  }
  // Wolves at night: red halo + glowing eyes, drawn after the darkness so the
  // threat reads at a glance even when the contact sheet is shrunk. Only at
  // night — in daylight the wolves are already fully visible. The silhouette
  // itself is re-drawn here too: the night overlay dims everything drawn
  // before it to ~a third of its brightness, so a body drawn only before the
  // overlay can never read as a creature, however light its colours are.
  if (pack && darkness(world) > 0.2) {
    for (const w of pack.wolves) {
      if (w.health <= 0) continue;
      const sx = w.x - cam.x;
      const sy = w.y - cam.y;
      if (sx < -60 || sx > cam.w + 60 || sy < -60 || sy > cam.h + 60) continue;
      const dir = w.state === 'flee' ? -1 : 1;
      const bob = Math.sin(t * 9 + w.phase) * 1.5;
      const halo = ctx.createRadialGradient(sx, sy - 4, 4, sx, sy - 4, 48);
      halo.addColorStop(0, 'rgba(190,40,26,0.28)');
      halo.addColorStop(0.6, 'rgba(190,40,26,0.10)');
      halo.addColorStop(1, 'rgba(190,40,26,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sx, sy - 4, 48, 0, Math.PI * 2);
      ctx.fill();
      // Bright silhouette, same pose as drawWolf, at full brightness.
      ctx.save();
      ctx.translate(sx, sy + bob * 0.3);
      ellipse(ctx, 0, 0, 20, 11, '#b9c0d2');
      ctx.fillStyle = '#8b93a8';
      ctx.beginPath();
      ctx.moveTo(-18, -2);
      ctx.quadraticCurveTo(-32, -8, -30, 2);
      ctx.quadraticCurveTo(-24, 4, -18, 3);
      ctx.closePath();
      ctx.fill();
      const hx = dir * 20;
      circle(ctx, hx, -6, 10, '#c3cadb');
      ctx.fillStyle = '#c3cadb';
      ctx.beginPath();
      ctx.moveTo(hx - 6, -13);
      ctx.lineTo(hx - 3, -21);
      ctx.lineTo(hx, -13);
      ctx.moveTo(hx + 2, -13);
      ctx.lineTo(hx + 5, -21);
      ctx.lineTo(hx + 8, -13);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5a6072';
      ctx.beginPath();
      ctx.moveTo(hx + dir * 6, -8);
      ctx.lineTo(hx + dir * 16, -4);
      ctx.lineTo(hx + dir * 6, -1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7d8499';
      ctx.lineWidth = 3.5;
      const legSwing = Math.sin(t * 10 + w.phase) * 4;
      ctx.beginPath();
      ctx.moveTo(-10, 6); ctx.lineTo(-10 + legSwing, 14);
      ctx.moveTo(10, 6); ctx.lineTo(10 - legSwing, 14);
      ctx.moveTo(-4, 7); ctx.lineTo(-4 - legSwing, 14);
      ctx.moveTo(4, 7); ctx.lineTo(4 + legSwing, 14);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(240,244,252,0.95)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(hx, -6, 10, 0, Math.PI * 2);
      ctx.stroke();
      // Glowing eye, same spot as in drawWolf (dir * 23, -9).
      const ex = dir * 23;
      const ey = -9;
      const eyeColor = w.state === 'hunt' || w.state === 'attack' ? '#ff5a3c' : '#ffd34d';
      const glow = ctx.createRadialGradient(ex, ey, 1, ex, ey, 14);
      glow.addColorStop(0, eyeColor);
      glow.addColorStop(0.45, eyeColor === '#ff5a3c' ? 'rgba(255,90,60,0.6)' : 'rgba(255,211,77,0.6)');
      glow.addColorStop(1, 'rgba(255,90,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ex, ey, 14, 0, Math.PI * 2);
      ctx.fill();
      circle(ctx, ex, ey, 5, eyeColor);
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawRain(ctx, canvas, world, t) {
  if (!world.rain) return;
  ctx.save();
  ctx.strokeStyle = `rgba(180,200,230,${0.35 * world.rain.intensity})`;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 90; i += 1) {
    const x = ((i * 137.5 + t * 320) % (canvas.width + 40)) - 20;
    const y = ((i * 89.3 + t * 700) % (canvas.height + 40)) - 20;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 16);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFog(ctx, canvas, world, t) {
  ctx.save();
  for (let i = 0; i < 5; i += 1) {
    const fx = ((i * 331 + t * 12) % (canvas.width + 500)) - 250;
    const fy = (i * 173) % canvas.height;
    const g = ctx.createRadialGradient(fx, fy, 10, fx, fy, 260);
    g.addColorStop(0, 'rgba(210,220,225,0.07)');
    g.addColorStop(1, 'rgba(210,220,225,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(fx, fy, 260, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// --- HUD ---
function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) {
    roundRect(ctx, x + 2, y + 2, (w - 4) * Math.max(0, Math.min(1, frac)), h - 4, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 8, y + h / 2 + 4);
  if (text) {
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 8, y + h / 2 + 4);
  }
}

function drawHud(ctx, canvas, state) {
  const { world, player, pack } = state;
  const pad = 16;
  // Top-left: vitals.
  bar(ctx, pad, pad, 240, 22, player.health / PLAYER.maxHealth, player.health < 30 ? '#e84c3d' : '#57b25e', '♥ Health', `${Math.ceil(player.health)}`);
  bar(ctx, pad, pad + 28, 240, 22, player.hunger / PLAYER.maxHunger, player.hunger < 25 ? '#e8a33d' : '#d98a2b', '🍖 Hunger', `${Math.ceil(player.hunger)}`);
  bar(ctx, pad, pad + 56, 240, 16, player.stamina / PLAYER.maxStamina, '#5aa3d8', 'Stamina', '');
  // Top-centre: day + clock.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, canvas.width / 2 - 130, pad, 260, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(`Day ${world.day} of ${TIME.winDays} — ${timeLabel(world)}`, canvas.width / 2, pad + 21);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#ffd34d';
  ctx.fillText(`${clockLabel(world)}   ${world.rain ? '☂ Rain' : isNight(world) ? '🌙 Night — wolves hunt' : '☀ Clear'}`, canvas.width / 2, pad + 38);
  // Top-right: score + wolves.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, canvas.width - 216, pad, 200, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`Score ${state.score}`, canvas.width - 28, pad + 21);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = pack.wolves.length ? '#ff8a70' : '#bfe3b0';
  ctx.fillText(pack.wolves.length ? `🐺 ${pack.wolves.length} wolf${pack.wolves.length > 1 ? 'es' : ''} near` : 'No wolves near', canvas.width - 28, pad + 38);
  // Bottom: hotbar + inventory counts.
  const slotW = 88;
  const totalW = HOTBAR.length * (slotW + 8) + 8;
  const startX = (canvas.width - totalW) / 2;
  const y = canvas.height - 78;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, startX - 8, y - 8, totalW + 16, 62, 10);
  ctx.fill();
  const shortNames = { berry: 'Berry', mushroom: 'Mistcap', meal: 'Meal', bandage: 'Bandage' };
  HOTBAR.forEach((slot, i) => {
    const x = startX + i * (slotW + 8);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(ctx, x, y, slotW, 46, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, slotW, 46, 8);
    ctx.stroke();
    const count = player.inventory[slot.item] || 0;
    const def = ITEMS[slot.item];
    ctx.fillStyle = def.color;
    circle(ctx, x + 18, y + 18, 9, def.color);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`×${count}`, x + 32, y + 23);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#d8d8d8';
    ctx.fillText(`${slot.key} ${shortNames[slot.item]}`, x + 5, y + 41);
  });
  // Materials strip above the hotbar.
  ctx.textAlign = 'center';
  ctx.font = '13px system-ui, sans-serif';
  const mats = ['wood', 'stone', 'fiber'].map((id) => `${ITEMS[id].name}: ${player.inventory[id] || 0}`).join('   •   ');
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  const mw = ctx.measureText(mats).width + 24;
  roundRect(ctx, (canvas.width - mw) / 2, y - 34, mw, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText(mats, canvas.width / 2, y - 17);
  // Controls hint, bottom-left.
  ctx.textAlign = 'left';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('WASD move · Mouse aim · Click chop / attack · E gather · Space roll · C craft · 1-4 use', pad, canvas.height - 14);
  // Toasts (centre-top, under the day pill).
  let ty = pad + 58;
  for (const toast of state.toasts) {
    ctx.globalAlpha = Math.min(1, toast.ttl * 1.5);
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(toast.text).width + 28;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    roundRect(ctx, canvas.width / 2 - tw / 2, ty, tw, 26, 8);
    ctx.fill();
    ctx.fillStyle = toast.color || '#fff';
    ctx.fillText(toast.text, canvas.width / 2, ty + 18);
    ty += 32;
  }
  ctx.globalAlpha = 1;
}

function drawCraftPanel(ctx, canvas, state) {
  const { world, player } = state;
  const panelW = 430;
  const panelH = 60 + RECIPES.length * 52;
  const x = (canvas.width - panelW) / 2;
  const y = (canvas.height - panelH) / 2;
  ctx.fillStyle = 'rgba(12,16,12,0.92)';
  roundRect(ctx, x, y, panelW, panelH, 12);
  ctx.fill();
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, panelW, panelH, 12);
  ctx.stroke();
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Crafting — Embervale', x + 20, y + 32);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#c8c8c8';
  ctx.fillText('Click a recipe or press its number · C / Esc to close', x + 20, y + 52);
  const nearFire = nearestCampfire(world, player.x, player.y, STRUCTURE.cookRadius) !== null;
  RECIPES.forEach((r, i) => {
    const ry = y + 62 + i * 52;
    const reason = craftBlockReason(r, player.inventory, nearFire);
    const ok = reason === null;
    ctx.fillStyle = ok ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
    roundRect(ctx, x + 12, ry, panelW - 24, 44, 8);
    ctx.fill();
    ctx.fillStyle = ok ? '#fff' : '#9a9a9a';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${r.name}`, x + 24, ry + 19);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = ok ? '#c8c8c8' : '#8a8a8a';
    ctx.fillText(r.blurb, x + 24, ry + 36);
    const cost = Object.entries(r.cost).map(([id, n]) => `${n} ${ITEMS[id].name}`).join(' + ');
    ctx.textAlign = 'right';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = ok ? '#8fd98a' : '#e88a7a';
    ctx.fillText(reason || cost, x + panelW - 24, ry + 27);
    ctx.textAlign = 'left';
  });
  // Store the panel geometry for click handling.
  state.craftPanel = { x, y, w: panelW, h: panelH, rowY: y + 62, rowH: 52 };
}

function drawTitle(ctx, canvas, state) {
  ctx.fillStyle = 'rgba(6,12,8,0.72)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERVALE', canvas.width / 2, canvas.height / 2 - 90);
  ctx.fillStyle = '#fff';
  ctx.font = '22px Georgia, serif';
  ctx.fillText('Five days. One misty island. Stay by the fire.', canvas.width / 2, canvas.height / 2 - 50);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3c0';
  const lines = [
    'Chop pines, mine stone, pick berries and mushrooms.',
    'Craft a campfire before dark — shadow wolves hunt at night.',
    'Eat to stay alive. Survive all five days to win.',
    '',
    'WASD / arrows — move      Mouse — aim, click — chop / attack',
    'E — gather      Space — dodge roll      C — crafting      1-4 — eat / use',
    '',
    'Click or press Enter to begin',
  ];
  lines.forEach((line, i) => ctx.fillText(line, canvas.width / 2, canvas.height / 2 + 10 + i * 26));
  if (state.best > 0) {
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`Best run so far: ${state.best} points`, canvas.width / 2, canvas.height / 2 + 10 + lines.length * 26 + 8);
  }
}

function drawEnd(ctx, canvas, state, won) {
  ctx.fillStyle = won ? 'rgba(10,26,12,0.78)' : 'rgba(20,6,6,0.78)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd34d' : '#ff8a70';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(won ? 'YOU SURVIVED EMBERVALE' : 'THE MIST TOOK YOU', canvas.width / 2, canvas.height / 2 - 70);
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Days survived: ${state.world.day}   •   Gathered: ${state.world.stats.gathered}   •   Crafted: ${state.world.stats.crafted}   •   Wolves slain: ${state.world.stats.kills}`, canvas.width / 2, canvas.height / 2 - 24);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffd34d';
  ctx.fillText(`Final score: ${state.score}`, canvas.width / 2, canvas.height / 2 + 22);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3c0';
  ctx.fillText('Press R to play again', canvas.width / 2, canvas.height / 2 + 64);
}

// --- main draw ---
export function draw(ctx, canvas, state, t) {
  const { world, player, pack } = state;
  const vw = canvas.width;
  const vh = canvas.height;
  const cam = {
    x: Math.max(0, Math.min(WORLD.width - vw, player.x - vw / 2)),
    y: Math.max(0, Math.min(WORLD.height - vh, player.y - vh / 2)),
    w: vw,
    h: vh,
  };
  if (state.shotCamera) {
    cam.x = state.shotCamera.x;
    cam.y = state.shotCamera.y;
  }
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, cam, world, t);
  // Sort drawables by y so nearer things overlap farther ones.
  const drawables = [];
  for (const tree of world.trees) drawables.push({ y: tree.y, fn: () => drawTree(ctx, tree, t) });
  for (const rock of world.rocks) drawables.push({ y: rock.y, fn: () => drawRock(ctx, rock) });
  for (const bush of world.bushes) drawables.push({ y: bush.y, fn: () => drawBush(ctx, bush) });
  for (const m of world.mushrooms) drawables.push({ y: m.y, fn: () => drawMushroom(ctx, m) });
  for (const s of world.structures) {
    drawables.push({ y: s.y, fn: () => (s.kind === 'campfire' ? drawCampfire(ctx, s, t) : s.kind === 'spikes' ? drawSpikes(ctx, s) : drawWall(ctx, s)) });
  }
  for (const w of pack.wolves) drawables.push({ y: w.y, fn: () => drawWolf(ctx, w, t) });
  drawables.push({ y: player.y, fn: () => drawPlayer(ctx, player, t) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  drawDrops(ctx, world, t);
  drawMessages(ctx, world, cam);
  ctx.restore();

  drawLighting(ctx, canvas, cam, world, player, pack, t);
  drawNightGlows(ctx, cam, world, player, pack, t);
  drawFog(ctx, canvas, world, t);
  drawRain(ctx, canvas, world, t);

  if (state.screen === SCREEN_PLAY) {
    drawHud(ctx, canvas, state);
    if (state.craftOpen) drawCraftPanel(ctx, canvas, state);
  } else if (state.screen === SCREEN_TITLE) {
    drawHud(ctx, canvas, state);
    drawTitle(ctx, canvas, state);
  } else if (state.screen === SCREEN_OVER) {
    drawHud(ctx, canvas, state);
    drawEnd(ctx, canvas, state, false);
  } else if (state.screen === SCREEN_WIN) {
    drawHud(ctx, canvas, state);
    drawEnd(ctx, canvas, state, true);
  }
}
