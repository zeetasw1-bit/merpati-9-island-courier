// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (chase the next ring, mind the hills, land when the fuel runs low), so
// the frame is what a short game really looks like and the same seed always gives
// the same frame.

import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 42;
const END_LIMIT_SECONDS = 600;

/**
 * Steer one step: chase the next ring, or the next runway when the fuel is low,
 * and climb whenever a hill rises ahead — unless `blind` is true, in which case
 * the pilot flies straight on, as a hurried player does, and comes to grief.
 */
function autopilot(state, world, blind) {
  const plane = state.plane;
  const course = state.course;
  let pitch = 0;
  let throttle = 0;
  if (plane.speed < 74) throttle = 1;
  else if (plane.speed > 118) throttle = -1;

  const ring = world.nextRing();
  const landing = world.nextLanding();
  if (ring) {
    if (ring.y > plane.y + 24) pitch = -1;
    else if (ring.y < plane.y - 24) pitch = 1;
  } else if (landing && plane.fuel < 55) {
    const ground = state.terrain.groundHeight(plane.x);
    if (plane.y > ground + 40) pitch = 1;
    if (plane.speed > 62) throttle = -1;
  } else if (plane.y < 210) {
    pitch = -1;
  } else if (plane.y > 260) {
    pitch = 1;
  }
  if (!blind) {
    const ahead = state.terrain.groundHeight(plane.x + 260);
    if (ahead > plane.y - 70) pitch = -1;
    const near = state.terrain.groundHeight(plane.x + 120);
    if (near > plane.y - 40) pitch = -1;
  }
  return { pitch, throttle };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { pitch: 0, throttle: 0 }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const blind = name === 'end';
  const limit = blind ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    if (world.step(STEP, autopilot(world.state, world, blind), false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
