// The course: glowing rings to fly through and runway strips to land on, one set
// per mission. Rings sit in the sky ahead of the plane, always clear of the hills;
// landings point at real runway strips the terrain generator laid down.

import { MISSIONS, RING } from './config.js';

export function createCourse(random, terrain, missionIndex) {
  const mission = MISSIONS[Math.min(missionIndex, MISSIONS.length - 1)];
  const rings = [];
  let x = terrain.homeRunwayEnd + 300;
  for (let i = 0; i < mission.rings; i += 1) {
    x += random.range(700, 1050);
    let y = random.range(130, 380);
    const ground = terrain.groundHeight(x);
    if (y < ground + 90) y = ground + 90;
    if (y > 560) y = 560;
    rings.push({ x, y, passed: false });
  }
  // Landing targets: the first runway strips after home base, in order.
  const landingTargets = [];
  for (let i = 1; i < terrain.islands.length && landingTargets.length < mission.landings; i += 1) {
    const island = terrain.islands[i];
    if (island.runway) landingTargets.push({ x0: island.runway.x0, x1: island.runway.x1 });
  }
  return {
    mission,
    missionIndex,
    rings,
    landingTargets,
    landingsDone: 0,
    ringsDone: 0,
  };
}

/** The next ring the pilot should aim for, or null when they are all flown. */
export function nextRing(course) {
  for (let i = 0; i < course.rings.length; i += 1) {
    if (!course.rings[i].passed) return course.rings[i];
  }
  return null;
}

/** The runway strip the pilot should land on next, or null. */
export function nextLanding(course) {
  if (course.landingsDone >= course.landingTargets.length) return null;
  return course.landingTargets[course.landingsDone];
}

/**
 * Check the plane against the course. Returns { ring, landed, complete } where
 * ring is the ring just flown (or null), landed is true on a clean touchdown, and
 * complete is true when the mission's rings and landings are all done.
 */
export function courseCheck(course, plane, terrain) {
  let ring = null;
  for (let i = 0; i < course.rings.length; i += 1) {
    const r = course.rings[i];
    if (r.passed) continue;
    const dx = plane.x - r.x;
    const dy = plane.y - r.y;
    if (dx * dx + dy * dy < RING.radius * RING.radius) {
      r.passed = true;
      course.ringsDone += 1;
      ring = r;
      break;
    }
  }
  let landed = false;
  const runway = terrain.runwayAt(plane.x);
  if (runway && plane.y <= terrain.groundHeight(plane.x) + 2 && Math.abs(plane.vy) < 4.5 && plane.speed < 72) {
    const target = nextLanding(course);
    if (target && plane.x >= target.x0 && plane.x <= target.x1) {
      course.landingsDone += 1;
      landed = true;
    }
  }
  const complete = course.ringsDone >= course.rings.length && course.landingsDone >= course.landingTargets.length;
  return { ring, landed, complete };
}
