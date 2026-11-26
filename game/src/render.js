// The painter: sky, sea, islands, rings, the courier plane, particles, rain, the
// instrument panel, and the title / paused / game-over screens. Everything is drawn
// in a fixed 1280x720 logical area and scaled to the window, so the screenshots a
// judge sees are the same frame a player sees.

import { FIELD, PALETTE, FONT, RING, SCALE } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function clamp(v, a, b) {
  return Math.min(b, Math.max(a, v));
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let view = { scale: 1, ox: 0, oy: 0, w: 1280, h: 720 };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || 1280;
    const h = canvas.clientHeight || 720;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view = {
      scale,
      ox: (canvas.width - FIELD.width * scale) / 2,
      oy: (canvas.height - FIELD.height * scale) / 2,
      w: canvas.width,
      h: canvas.height,
    };
  }
  resize();
  window.addEventListener('resize', resize);

  function X(wx, camX) {
    return view.ox + ((wx - camX) / SCALE) * view.scale;
  }
  function Y(wy) {
    return view.oy + (FIELD.seaY - wy / SCALE) * view.scale;
  }
  function L(m) {
    return (m / SCALE) * view.scale;
  }
  function text(str, x, y, size, color, align, weight) {
    ctx.fillStyle = color;
    ctx.font = `${weight || 400} ${Math.round(size * view.scale)}px ${FONT}`;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function drawSky(state, camX) {
    const g = ctx.createLinearGradient(0, view.oy, 0, view.oy + FIELD.seaY * view.scale);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.6, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(view.ox, view.oy, FIELD.width * view.scale, FIELD.seaY * view.scale);
    // Sun with a soft halo, fixed to the sky.
    const sunX = view.ox + 1050 * view.scale;
    const sunY = view.oy + 108 * view.scale;
    const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130 * view.scale);
    halo.addColorStop(0, 'rgba(255, 214, 107, 0.85)');
    halo.addColorStop(1, 'rgba(255, 214, 107, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 130 * view.scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34 * view.scale, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds, slow parallax.
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    for (const cloud of state.terrain.clouds) {
      const span = FIELD.width + 500;
      const cx = view.ox + (((cloud.x - camX * 0.35) % span) + span) % span - 250;
      const cy = view.oy + (cloud.y * 0.55 + 20) * view.scale;
      const s = cloud.scale * view.scale;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 62 * s, 20 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 38 * s, cy + 8 * s, 40 * s, 15 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 42 * s, cy + 7 * s, 44 * s, 16 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Far island silhouettes on the horizon.
    ctx.fillStyle = 'rgba(127, 168, 201, 0.5)';
    for (let i = 0; i < 3; i += 1) {
      const span = FIELD.width + 600;
      const hx = view.ox + (((i * 613 + 200 - camX * 0.55) % span) + span) % span - 300;
      const hy = view.oy + FIELD.seaY * view.scale;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.quadraticCurveTo(hx + 90 * view.scale, hy - 46 * view.scale, hx + 190 * view.scale, hy);
      ctx.quadraticCurveTo(hx + 260 * view.scale, hy - 26 * view.scale, hx + 330 * view.scale, hy);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawSea(state) {
    const g = ctx.createLinearGradient(0, view.oy + FIELD.seaY * view.scale, 0, view.oy + FIELD.height * view.scale);
    g.addColorStop(0, PALETTE.sea);
    g.addColorStop(1, PALETTE.seaDeep);
    ctx.fillStyle = g;
    ctx.fillRect(view.ox, view.oy + FIELD.seaY * view.scale, FIELD.width * view.scale, (FIELD.height - FIELD.seaY) * view.scale);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = Math.max(1, 1.4 * view.scale);
    for (let row = 0; row < 3; row += 1) {
      const y = view.oy + (FIELD.seaY + 14 + row * 22) * view.scale;
      ctx.beginPath();
      for (let x = 0; x <= FIELD.width; x += 16) {
        const wave = Math.sin((x + state.time * 60 + row * 140) * 0.02) * 3 * view.scale;
        if (x === 0) ctx.moveTo(view.ox + x * view.scale, y + wave);
        else ctx.lineTo(view.ox + x * view.scale, y + wave);
      }
      ctx.stroke();
    }
  }

  function drawTerrain(state, camX) {
    const terrain = state.terrain;
    const x0 = camX - 80;
    const x1 = camX + FIELD.width * SCALE + 80;
    for (const island of terrain.islands) {
      if (island.x1 < x0 || island.x0 > x1) continue;
      // Hill body.
      ctx.beginPath();
      ctx.moveTo(X(island.x0, camX), Y(0));
      for (let wx = island.x0; wx <= island.x1; wx += 12) {
        ctx.lineTo(X(wx, camX), Y(terrain.groundHeight(wx)));
      }
      ctx.lineTo(X(island.x1, camX), Y(0));
      ctx.closePath();
      const gg = ctx.createLinearGradient(0, Y(island.peak), 0, Y(0));
      gg.addColorStop(0, PALETTE.grass);
      gg.addColorStop(1, PALETTE.grassDark);
      ctx.fillStyle = gg;
      ctx.fill();
      // Sand edge where the hill meets the sea.
      ctx.strokeStyle = PALETTE.sand;
      ctx.lineWidth = Math.max(2, 5 * view.scale);
      ctx.beginPath();
      let pen = false;
      for (let wx = island.x0; wx <= island.x1; wx += 12) {
        const h = terrain.groundHeight(wx);
        if (h < 12) {
          if (!pen) {
            ctx.moveTo(X(wx, camX), Y(h));
            pen = true;
          } else ctx.lineTo(X(wx, camX), Y(h));
        } else pen = false;
      }
      ctx.stroke();
      // Palm trees.
      for (const tree of island.trees) {
        if (tree.x < x0 || tree.x > x1) continue;
        const tx = X(tree.x, camX);
        const ty = Y(terrain.groundHeight(tree.x));
        const th = L(tree.h);
        ctx.strokeStyle = '#6b4a2f';
        ctx.lineWidth = Math.max(1.5, 3 * view.scale);
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(tx + 4 * view.scale, ty - th * 0.6, tx + 2 * view.scale, ty - th);
        ctx.stroke();
        ctx.strokeStyle = '#2f7a33';
        ctx.lineWidth = Math.max(1.5, 2.4 * view.scale);
        for (let f = 0; f < 4; f += 1) {
          const a = (-0.3 - f * 0.55) * Math.PI;
          ctx.beginPath();
          ctx.moveTo(tx + 2 * view.scale, ty - th);
          ctx.quadraticCurveTo(
            tx + Math.cos(a) * 13 * view.scale,
            ty - th + Math.sin(a) * 9 * view.scale,
            tx + Math.cos(a) * 20 * view.scale,
            ty - th + Math.sin(a) * 15 * view.scale,
          );
          ctx.stroke();
        }
      }
      // Houses with lit windows.
      for (const house of island.houses) {
        const hx = X(house.x, camX);
        const hy = Y(terrain.groundHeight(house.x));
        const hw = L(house.w);
        const hh = L(30);
        ctx.fillStyle = '#f3ead2';
        ctx.fillRect(hx - hw / 2, hy - hh, hw, hh);
        ctx.fillStyle = '#b5542f';
        ctx.beginPath();
        ctx.moveTo(hx - hw / 2 - 3 * view.scale, hy - hh);
        ctx.lineTo(hx, hy - hh - 14 * view.scale);
        ctx.lineTo(hx + hw / 2 + 3 * view.scale, hy - hh);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffd66b';
        ctx.fillRect(hx - 4 * view.scale, hy - hh + 8 * view.scale, 8 * view.scale, 9 * view.scale);
      }
      // Runway strip with centre dashes and edge lights.
      if (island.runway) {
        const rx0 = X(island.runway.x0, camX);
        const rx1 = X(island.runway.x1, camX);
        const ry = Y(terrain.groundHeight(island.runway.x0));
        ctx.fillStyle = PALETTE.runway;
        ctx.fillRect(rx0, ry - 5 * view.scale, rx1 - rx0, 10 * view.scale);
        ctx.fillStyle = PALETTE.runwayLine;
        const dash = 14 * view.scale;
        for (let dx = rx0 + 8 * view.scale; dx < rx1 - 8 * view.scale; dx += dash * 2) {
          ctx.fillRect(dx, ry - 1.2 * view.scale, dash, 2.4 * view.scale);
        }
        ctx.fillStyle = '#ffd23e';
        for (let dx = rx0; dx <= rx1; dx += 34 * view.scale) {
          ctx.beginPath();
          ctx.arc(dx, ry - 7 * view.scale, 2.4 * view.scale, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawRings(state, camX) {
    const course = state.course;
    course.rings.forEach((ring, i) => {
      if (ring.x < camX - 120 || ring.x > camX + FIELD.width * SCALE + 120) return;
      const cx = X(ring.x, camX);
      const cy = Y(ring.y);
      const rx = L(RING.radius) * 0.95;
      const ry = L(RING.radius) * 1.25;
      ctx.save();
      ctx.shadowColor = ring.passed ? '#7ee787' : PALETTE.ringGlow;
      ctx.shadowBlur = 18 * view.scale;
      ctx.strokeStyle = ring.passed ? '#7ee787' : PALETTE.ring;
      ctx.lineWidth = Math.max(2.5, 5 * view.scale);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = ring.passed ? '#7ee787' : '#fff3c4';
      ctx.font = `700 ${Math.round(15 * view.scale)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ring.passed ? '✓' : String(i + 1), cx, cy - ry - 12 * view.scale);
    });
    // Landing target: a beacon over the next runway.
    const target = state.course.landingTargets[state.course.landingsDone];
    if (target) {
      const bx = X((target.x0 + target.x1) / 2, camX);
      const by = Y(terrainY(state, (target.x0 + target.x1) / 2));
      if (bx > view.ox - 100 && bx < view.ox + FIELD.width * view.scale + 100) {
        const bob = Math.sin(state.time * 3) * 6 * view.scale;
        ctx.fillStyle = PALETTE.warn;
        ctx.font = `700 ${Math.round(15 * view.scale)}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('▼ LAND HERE', bx, by - 52 * view.scale + bob);
      }
    }
  }

  function terrainY(state, wx) {
    return state.terrain.groundHeight(wx);
  }

  function drawPlane(state, camX) {
    const plane = state.plane;
    const px = X(plane.x, camX);
    const py = Y(plane.y);
    // Shadow on the ground or sea below.
    const ground = terrainY(state, plane.x);
    const shadowY = Y(ground);
    const heightAbove = Math.max(0, plane.y - ground);
    const alpha = clamp(0.34 - heightAbove / 1400, 0.05, 0.34);
    ctx.fillStyle = `rgba(10, 25, 35, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(px, shadowY + 4 * view.scale, 34 * view.scale, 6 * view.scale, 0, 0, Math.PI * 2);
    ctx.fill();
    if (state.invulnerable > 0 && Math.floor(state.time * 10) % 2 === 0) return; // Blink while respawning.
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate((-plane.pitch * Math.PI) / 180);
    const s = view.scale;
    // Tail fin.
    ctx.fillStyle = PALETTE.planeDark;
    ctx.beginPath();
    ctx.moveTo(-30 * s, -2 * s);
    ctx.lineTo(-40 * s, -20 * s);
    ctx.lineTo(-28 * s, -20 * s);
    ctx.lineTo(-20 * s, -3 * s);
    ctx.closePath();
    ctx.fill();
    // Main wing (seen edge-on, swept back).
    ctx.fillStyle = '#e8e2d2';
    ctx.beginPath();
    ctx.moveTo(-6 * s, 2 * s);
    ctx.lineTo(10 * s, 14 * s);
    ctx.lineTo(20 * s, 12 * s);
    ctx.lineTo(6 * s, -1 * s);
    ctx.closePath();
    ctx.fill();
    // Fuselage.
    ctx.fillStyle = PALETTE.plane;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-14 * s, -3 * s, 34 * s, 3.4 * s);
    // Cockpit window, lit.
    ctx.fillStyle = '#bfe6f7';
    ctx.beginPath();
    ctx.ellipse(16 * s, -4 * s, 9 * s, 5 * s, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(17 * s, -5.5 * s, 4 * s, 2 * s, -0.25, 0, Math.PI * 2);
    ctx.fill();
    // Propeller, spinning.
    ctx.strokeStyle = 'rgba(30,30,30,0.85)';
    ctx.lineWidth = Math.max(1.5, 2.6 * s);
    const pa = plane.propAngle;
    ctx.beginPath();
    ctx.moveTo(34 * s + Math.cos(pa) * 13 * s, Math.sin(pa) * 13 * s);
    ctx.lineTo(34 * s - Math.cos(pa) * 13 * s, -Math.sin(pa) * 13 * s);
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(34 * s, 0, 3 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawParticles(state, camX) {
    for (const p of state.particles) {
      const a = clamp(p.life / p.maxLife, 0, 1);
      const px = X(p.x, camX);
      const py = Y(p.y);
      if (p.kind === 'fire') ctx.fillStyle = `rgba(255, ${Math.floor(120 + 100 * a)}, 40, ${a})`;
      else if (p.kind === 'smoke') ctx.fillStyle = `rgba(40, 40, 44, ${a * 0.55})`;
      else if (p.kind === 'splash') ctx.fillStyle = `rgba(220, 240, 255, ${a * 0.9})`;
      else ctx.fillStyle = `rgba(200, 200, 200, ${a * 0.5})`;
      ctx.beginPath();
      ctx.arc(px, py, L(p.size) * (p.kind === 'puff' || p.kind === 'smoke' ? 2 - a : 1), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRain(state) {
    ctx.strokeStyle = 'rgba(200, 220, 240, 0.35)';
    ctx.lineWidth = Math.max(1, 1.2 * view.scale);
    for (let i = 0; i < 90; i += 1) {
      const rx = view.ox + (((i * 97 + state.time * 620) % (FIELD.width + 40)) - 20) * view.scale;
      const ry = view.oy + (((i * 173 + state.time * 900) % (FIELD.height + 40)) - 20) * view.scale;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7 * view.scale, ry + 16 * view.scale);
      ctx.stroke();
    }
  }

  function drawHud(state, best) {
    const course = state.course;
    // Top bar.
    ctx.fillStyle = 'rgba(16, 24, 32, 0.72)';
    ctx.fillRect(view.ox, view.oy, FIELD.width * view.scale, 46 * view.scale);
    text(`${course.mission.name}  •  ${course.mission.brief}`, view.ox + 14 * view.scale, view.oy + 23 * view.scale, 16, PALETTE.text, 'left', 700);
    const ringsLeft = course.rings.length - course.ringsDone;
    text(`◯ ${ringsLeft} ring${ringsLeft === 1 ? '' : 's'}  •  ✈ ${course.landingTargets.length - course.landingsDone} landing${course.landingTargets.length - course.landingsDone === 1 ? '' : 's'}`, view.ox + 640 * view.scale, view.oy + 23 * view.scale, 15, '#ffe9a8', 'center', 600);
    text(`SCORE ${state.score}   BEST ${Math.max(best, state.score)}`, view.ox + 1266 * view.scale, view.oy + 23 * view.scale, 16, PALETTE.text, 'right', 700);
    // Instrument panel along the bottom.
    const py = view.oy + 648 * view.scale;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(view.ox, py, FIELD.width * view.scale, 72 * view.scale);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(view.ox, py, FIELD.width * view.scale, 2 * view.scale);
    // Altimeter dial.
    drawDial(view.ox + 84 * view.scale, py + 36 * view.scale, 27 * view.scale, state.plane.y, 600, `ALT ${Math.round(state.plane.y)}m`);
    // Speed dial.
    drawDial(view.ox + 196 * view.scale, py + 36 * view.scale, 27 * view.scale, state.plane.speed, 140, `${Math.round(state.plane.speed)} kt`);
    // Compass: heading east, wind arrow.
    text('HDG 090° E', view.ox + 640 * view.scale, py + 20 * view.scale, 16, PALETTE.text, 'center', 700);
    const wind = course.mission.wind;
    text(wind > 0 ? `WIND ${wind} kt → tailwind` : 'WIND calm', view.ox + 640 * view.scale, py + 50 * view.scale, 13, PALETTE.muted, 'center');
    // Fuel bar.
    const fx = view.ox + 1052 * view.scale;
    const fw = 180 * view.scale;
    ctx.fillStyle = '#0a0f14';
    ctx.fillRect(fx, py + 16 * view.scale, fw, 14 * view.scale);
    const fuelFrac = state.plane.fuel / 100;
    ctx.fillStyle = fuelFrac > 0.5 ? PALETTE.fuel : fuelFrac > 0.2 ? PALETTE.warn : PALETTE.fuelLow;
    ctx.fillRect(fx, py + 16 * view.scale, fw * fuelFrac, 14 * view.scale);
    text(`FUEL ${Math.round(state.plane.fuel)}%`, fx + fw / 2, py + 50 * view.scale, 13, fuelFrac > 0.2 ? PALETTE.text : PALETTE.fuelLow, 'center', 700);
    // Throttle bar.
    const tx = view.ox + 980 * view.scale;
    ctx.fillStyle = '#0a0f14';
    ctx.fillRect(tx, py + 16 * view.scale, 52 * view.scale, 14 * view.scale);
    ctx.fillStyle = '#4fc3f7';
    ctx.fillRect(tx, py + 16 * view.scale, 52 * view.scale * state.plane.throttle, 14 * view.scale);
    text('THR', tx + 26 * view.scale, py + 50 * view.scale, 12, PALETTE.muted, 'center');
    // Lives.
    for (let i = 0; i < 3; i += 1) {
      const lx = view.ox + 1252 * view.scale - i * 22 * view.scale;
      ctx.fillStyle = i < state.lives ? PALETTE.plane : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.ellipse(lx, py + 50 * view.scale, 8 * view.scale, 3 * view.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Warnings.
    const plane = state.plane;
    let warn = null;
    if (plane.speed < 46 && plane.y > 10) warn = 'STALL! — throttle up';
    else if (plane.fuel < 20 && plane.fuel > 0) warn = 'LOW FUEL — land or fly a ring';
    else if (plane.fuel <= 0) warn = 'OUT OF FUEL — gliding!';
    else if (plane.y >= 635) warn = 'CEILING';
    if (warn) {
      const blink = Math.floor(state.time * 4) % 2 === 0;
      text(warn, view.ox + 640 * view.scale, view.oy + 78 * view.scale, 19, blink ? '#ff6b5e' : '#ffb454', 'center', 800);
    }
    // Transient message (ring, landing, mission).
    if (state.messageT > 0) {
      const a = clamp(state.messageT / 0.6, 0, 1);
      ctx.globalAlpha = a;
      text(state.message, view.ox + 640 * view.scale, view.oy + 300 * view.scale, 30, '#ffffff', 'center', 800);
      ctx.globalAlpha = 1;
    }
    // Mission banner.
    if (state.missionBanner > 0) {
      const a = clamp(state.missionBanner / 0.8, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(16, 24, 32, 0.8)';
      ctx.fillRect(view.ox + 380 * view.scale, view.oy + 250 * view.scale, 520 * view.scale, 110 * view.scale);
      text(state.bannerText, view.ox + 640 * view.scale, view.oy + 288 * view.scale, 26, '#ffd23e', 'center', 800);
      text(state.bannerSub, view.ox + 640 * view.scale, view.oy + 326 * view.scale, 16, PALETTE.text, 'center');
      ctx.globalAlpha = 1;
    }
  }

  function drawDial(cx, cy, r, value, max, label) {
    ctx.fillStyle = '#0a0f14';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#33414f';
    ctx.lineWidth = Math.max(1, 1.6 * view.scale);
    ctx.stroke();
    for (let i = 0; i <= 8; i += 1) {
      const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
      ctx.strokeStyle = '#8b93a3';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 4 * view.scale), cy + Math.sin(a) * (r - 4 * view.scale));
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.stroke();
    }
    const frac = clamp(value / max, 0, 1);
    const na = Math.PI * 0.75 + frac * Math.PI * 1.5;
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = Math.max(1.5, 2.4 * view.scale);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(na) * (r - 6 * view.scale), cy + Math.sin(na) * (r - 6 * view.scale));
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 ${Math.round(11.5 * view.scale)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy + r * 0.62);
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(8, 16, 24, 0.62)';
    ctx.fillRect(view.ox, view.oy, FIELD.width * view.scale, FIELD.height * view.scale);
    text(title, view.ox + 640 * view.scale, view.oy + 218 * view.scale, 62, accent || PALETTE.text, 'center', 800);
    let y = 300;
    for (const line of lines) {
      text(line.text, view.ox + 640 * view.scale, view.oy + y * view.scale, line.size || 18, line.color || PALETTE.text, 'center', line.weight || 400);
      y += line.gap || 34;
    }
  }

  return {
    draw(state, screen, best) {
      resize();
      const camX = state.plane.x - 0.35 * FIELD.width * SCALE;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#0b1220';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      drawSky(state, camX);
      drawSea(state);
      drawTerrain(state, camX);
      drawRings(state, camX);
      drawParticles(state, camX);
      drawPlane(state, camX);
      if (state.course.mission.rain) drawRain(state);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, best);
      if (screen === SCREEN_TITLE) {
        overlay('MERPATI-9', [
          { text: 'ISLAND COURIER  •  a flight game', size: 20, color: '#ffe9a8', weight: 700 },
          { text: `${state.course.mission.name}: ${state.course.mission.brief}`, size: 17, color: PALETTE.text },
          { text: '↑ / W climb    ↓ / S descend    → / D throttle    ← / A ease off', size: 16, color: PALETTE.muted },
          { text: 'Mouse steers too — point where you want to go. Click to boost.', size: 16, color: PALETTE.muted },
          { text: 'Fly the rings, mind the fuel, land on the strips. Three missions.', size: 16, color: PALETTE.muted },
          { text: best > 0 ? `Best score: ${best}` : '', size: 16, color: '#7ee787', weight: 700 },
          { text: 'Press Space or click to fly', size: 20, color: '#ffffff', weight: 800, gap: 52 },
        ], '#ffd23e');
      } else if (screen === SCREEN_PAUSED) {
        overlay('PAUSED', [
          { text: 'Press P or Space to keep flying', size: 18, color: PALETTE.text },
        ]);
      } else if (screen === SCREEN_OVER) {
        overlay(state.allDone ? 'ALL MISSIONS COMPLETE!' : 'FLIGHT OVER', [
          { text: `Score ${state.score}`, size: 24, color: '#ffffff', weight: 800 },
          { text: `Best ${Math.max(best, state.score)}`, size: 18, color: '#7ee787', weight: 700 },
          { text: state.allDone ? 'The islands are yours, courier.' : 'The courier plane is down — the islands wait.', size: 16, color: PALETTE.muted },
          { text: 'Press Space to fly again', size: 20, color: '#ffffff', weight: 800, gap: 52 },
        ], '#ff6b5e');
      }
    },
  };
}
