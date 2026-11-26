// The courier plane: throttle, pitch, lift and stall, in plain arcade physics.
// Speed comes from the throttle; lift grows with the square of speed, so a slow
// plane sinks and a fast one climbs. Wind pushes the plane along and, in a storm,
// gusts shove it up and down. Fuel burns faster the harder the throttle is open.

import { PLANE } from './config.js';

const KNOT_TO_MS = 0.514444;

export function createPlane() {
  return {
    /** World x in metres. */
    x: 0,
    /** Altitude in metres above the sea. */
    y: 0,
    /** Vertical speed in m/s (positive is climbing). */
    vy: 0,
    /** Knots. */
    speed: 0,
    /** Degrees, positive is nose up. */
    pitch: 0,
    /** 0 to 1. */
    throttle: 0,
    fuel: PLANE.fuelTank,
    /** Seconds since the last ring, for the score bonus. */
    propAngle: 0,
  };
}

export function resetPlane(plane, x, y) {
  plane.x = x;
  plane.y = y;
  plane.vy = 0;
  plane.speed = PLANE.cruiseSpeed;
  plane.pitch = 0;
  plane.throttle = 0.55;
  plane.fuel = PLANE.fuelTank;
  plane.propAngle = 0;
}

/**
 * Advance the plane one fixed step. `steer` is { pitch: -1|0|1, throttle: -1|0|1 },
 * `wind` is the mission's wind in m/s, `gust` a storm shove in m/s^2 (0 in calm air).
 * Returns true while the engine is running.
 */
export function stepPlane(plane, steer, dt, wind, gust) {
  const running = plane.fuel > 0;
  if (running) {
    plane.throttle = Math.min(1, Math.max(0, plane.throttle + steer.throttle * 0.55 * dt));
  } else {
    plane.throttle = 0;
  }
  const targetSpeed = PLANE.minSpeed + plane.throttle * (PLANE.maxSpeed - PLANE.minSpeed);
  const accel = plane.throttle > 0.5 ? PLANE.throttleAccel : PLANE.throttleAccel * 0.7;
  if (plane.speed < targetSpeed) plane.speed = Math.min(targetSpeed, plane.speed + accel * dt);
  else plane.speed = Math.max(targetSpeed, plane.speed - PLANE.drag * 2.4 * dt);

  plane.pitch += steer.pitch * -PLANE.pitchRate * dt;
  plane.pitch = Math.min(PLANE.maxPitchUp, Math.max(PLANE.maxPitchDown, plane.pitch));
  // A steep climb at low speed bleeds speed off, like a real wing.
  if (plane.pitch > 12 && plane.speed < PLANE.cruiseSpeed) {
    plane.speed = Math.max(PLANE.minSpeed, plane.speed - (plane.pitch - 12) * 0.9 * dt);
  }

  const speedMs = plane.speed * KNOT_TO_MS;
  const speedRatio = plane.speed / PLANE.cruiseSpeed;
  const lift = PLANE.liftAtCruise * speedRatio * speedRatio;
  const pitchRad = (plane.pitch * Math.PI) / 180;
  plane.vy += (lift - PLANE.gravity + gust) * dt;
  // The pitch line only lifts while the wing is flying: at stall speed the nose
  // goes up and the plane still sinks.
  plane.vy += speedMs * Math.sin(pitchRad) * 0.9 * Math.min(1, speedRatio * speedRatio) * dt;
  // The wing damps vertical speed toward the pitch line, so the plane feels flown.
  plane.vy *= 1 - Math.min(0.9, 2.2 * dt);
  plane.y += plane.vy * dt;
  plane.x += (speedMs * Math.cos(pitchRad) + wind) * dt;
  plane.propAngle += (6 + plane.throttle * 40) * dt;

  if (running) {
    const burn = PLANE.fuelBurnIdle + plane.throttle * (PLANE.fuelBurnFull - PLANE.fuelBurnIdle);
    plane.fuel = Math.max(0, plane.fuel - burn * dt);
  }
  return running;
}

/** True when the wing has stopped lifting: slow, nose heavy, sinking. */
export function isStalled(plane) {
  return plane.speed < PLANE.stallSpeed;
}
