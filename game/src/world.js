// The game itself: the plane, the course, the score, the lives, the crashes.
// One fixed step moves the world: the plane flies, rings are checked, landings are
// checked, the terrain is checked, and the mission advances when its work is done.

import { FIELD, PLANE, RING, STEP } from './config.js';
import { createRandom } from './random.js';
import { createTerrain } from './terrain.js';
import { createPlane, resetPlane, stepPlane } from './plane.js';
import { createCourse, courseCheck, nextRing, nextLanding } from './course.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_RING = 4;
export const EVENT_LAND = 8;
export const EVENT_MISSION = 16;

const CEILING = 640;

export function createWorld(random) {
  const terrain = createTerrain(random);
  const plane = createPlane();
  const state = {
    terrain,
    plane,
    course: null,
    missionIndex: 0,
    difficulty: 0,
    score: 0,
    lives: 3,
    time: 0,
    particles: [],
    message: '',
    messageT: 0,
    missionBanner: 0,
    bannerText: '',
    bannerSub: '',
    invulnerable: 0,
    allDone: false,
    puffT: 0,
  };

  function reset() {
    state.course = createCourse(random, terrain, 0);
    state.missionIndex = 0;
    state.difficulty = 0;
    state.score = 0;
    state.lives = 3;
    state.time = 0;
    state.particles = [];
    state.message = '';
    state.messageT = 0;
    state.missionBanner = 0;
    state.invulnerable = 0;
    state.allDone = false;
    // Take off from the start of home base's runway: flat strip, room to climb.
    const strip = terrain.islands[0].runway;
    resetPlane(plane, strip.x0 + 10, terrain.groundHeight(strip.x0 + 10) + 2);
  }

  function say(text, seconds) {
    state.message = text;
    state.messageT = seconds || 1.6;
  }

  function burst(x, y, kind, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = random.range(0, Math.PI * 2);
      const v = random.range(speed * 0.3, speed);
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 20,
        life: random.range(0.5, 1.1),
        maxLife: 1.1,
        kind,
        size: random.range(4, 10),
      });
    }
  }

  function respawn() {
    let rx = terrain.islands[0].runway.x0 + 10;
    let ry = terrain.groundHeight(rx) + 2;
    const rings = state.course.rings;
    for (let i = rings.length - 1; i >= 0; i -= 1) {
      if (rings[i].passed) {
        rx = rings[i].x - 260;
        ry = Math.max(220, rings[i].y);
        break;
      }
    }
    resetPlane(plane, rx, Math.max(ry, terrain.groundHeight(rx) + 120));
    plane.fuel = 60;
    state.invulnerable = 2.5;
  }

  function crash() {
    if (state.invulnerable > 0) return EVENT_HIT;
    state.lives -= 1;
    burst(plane.x, plane.y, 'fire', 14, 160);
    burst(plane.x, plane.y, 'smoke', 9, 90);
    say(state.lives > 0 ? `Crashed! ${state.lives} ${state.lives === 1 ? 'life' : 'lives'} left.` : 'Crashed!', 2);
    if (state.lives <= 0) return EVENT_HIT | EVENT_OVER;
    respawn();
    return EVENT_HIT;
  }

  function advanceMission() {
    state.score += 500;
    state.missionBanner = 3;
    if (state.missionIndex >= 2) {
      state.allDone = true;
      state.score += 1000;
      state.bannerText = 'ALL MISSIONS COMPLETE!';
      state.bannerSub = 'The islands are yours, courier. Keep flying for score.';
      state.difficulty += 3;
      state.course = createCourse(random, terrain, 2);
      return;
    }
    state.missionIndex += 1;
    state.bannerText = 'MISSION COMPLETE!';
    state.bannerSub = `Next: ${state.course.mission.name} — ${state.course.mission.brief}`;
    state.course = createCourse(random, terrain, state.missionIndex);
    state.bannerSub = `Next: ${state.course.mission.name} — ${state.course.mission.brief}`;
  }

  /**
   * Advance one fixed step. `steer` is { pitch: -1|0|1, throttle: -1|0|1 };
   * when `attract` is true the plane flies a gentle demo loop for the title screen.
   * Returns an EVENT_* bitmask.
   */
  function step(dt, steer, attract) {
    state.time += dt;
    if (state.messageT > 0) state.messageT -= dt;
    if (state.missionBanner > 0) state.missionBanner -= dt;
    if (state.invulnerable > 0) state.invulnerable -= dt;
    for (const cloud of terrain.clouds) {
      cloud.x += cloud.speed * dt;
      if (cloud.x > 25000) cloud.x = -400;
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 30 * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    if (attract) {
      const target = 230;
      const pitch = plane.y < target - 14 ? -1 : plane.y > target + 14 ? 1 : 0;
      stepPlane(plane, { pitch, throttle: plane.speed < 78 ? 1 : 0 }, dt, 0, 0);
      const ground = terrain.groundHeight(plane.x);
      if (plane.y < ground + 24) {
        plane.y = ground + 24;
        plane.vy = Math.max(plane.vy, 0);
      }
      if (plane.y > CEILING) plane.y = CEILING;
      state.puffT -= dt;
      if (state.puffT <= 0) {
        state.puffT = 0.09;
        state.particles.push({ x: plane.x - 36, y: plane.y, vx: -30, vy: 6, life: 0.6, maxLife: 0.6, kind: 'puff', size: 5 });
      }
      return 0;
    }

    const mission = state.course.mission;
    const wind = mission.wind + state.difficulty;
    const gust = mission.rain ? Math.sin(state.time * 1.9) * 2.6 + Math.sin(state.time * 4.7) * 1.3 : 0;
    const running = stepPlane(plane, steer, dt, wind, gust);
    if (plane.y > CEILING) {
      plane.y = CEILING;
      plane.vy = Math.min(plane.vy, 0);
    }
    state.puffT -= dt;
    if (state.puffT <= 0 && running) {
      state.puffT = 0.09;
      state.particles.push({ x: plane.x - 36, y: plane.y, vx: -30, vy: 6, life: 0.6, maxLife: 0.6, kind: 'puff', size: 5 });
    }

    let events = 0;
    const res = courseCheck(state.course, plane, terrain);
    if (res.ring) {
      state.score += RING.points;
      plane.fuel = Math.min(PLANE.fuelTank, plane.fuel + 9);
      say(`Ring! +${RING.points}`, 1.4);
      events |= EVENT_RING;
    }
    if (res.landed) {
      state.score += 150;
      plane.fuel = PLANE.fuelTank;
      plane.speed = Math.min(plane.speed, 55);
      say('Landed — fuel full! +150', 2);
      events |= EVENT_LAND;
    }
    if (res.complete) {
      advanceMission();
      events |= EVENT_MISSION;
    }

    // Ground and water: touching the ground is a crash, unless it is a landing.
    const ground = terrain.groundHeight(plane.x);
    if (plane.y <= ground) {
      const runway = terrain.runwayAt(plane.x);
      if (res.landed) {
        plane.y = ground + 1.5;
        plane.vy = 0;
      } else if (runway && Math.abs(plane.vy) < 4.5 && plane.speed < 72) {
        // Rolling out on a strip: brakes on, no crash.
        plane.y = ground + 1.5;
        plane.vy = 0;
        plane.speed = Math.max(0, plane.speed - 42 * dt);
      } else {
        if (ground <= 0.5) {
          burst(plane.x, 4, 'splash', 12, 130);
          say('Ditched in the sea!', 2);
        }
        events |= crash();
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, nextRing: () => nextRing(state.course), nextLanding: () => nextLanding(state.course) };
}
