// The islands: a seeded strip of land over the sea. Each island is a smooth hill
// with a sand edge, palm trees, a few houses, and sometimes a flat runway strip.
// The terrain never changes once built, so a fixed seed always flies the same route.

import { TERRAIN } from './config.js';

function smooth(t) {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
}

export function createTerrain(random) {
  const islands = [];
  const clouds = [];
  let x = 0;
  // The first island is home base: long, flat, with a runway to take off from.
  islands.push({
    x0: -200,
    x1: 900,
    peak: 70,
    runway: { x0: 60, x1: 60 + TERRAIN.runwayLength },
    trees: [],
    houses: [{ x: 700, w: 46 }],
  });
  x = 900;
  let placed = 0;
  while (x < 26000) {
    const gap = random.range(TERRAIN.islandGapMin, TERRAIN.islandGapMax);
    const width = random.range(TERRAIN.islandWidthMin, TERRAIN.islandWidthMax);
    const x0 = x + gap;
    const x1 = x0 + width;
    const peak = random.range(TERRAIN.hillHeightMin, TERRAIN.hillHeightMax);
    const island = { x0, x1, peak, runway: null, trees: [], houses: [] };
    // About one island in three has a runway strip on its flat top.
    if (random.chance(0.34)) {
      const rx = x0 + random.range(40, Math.max(41, width - TERRAIN.runwayLength - 40));
      island.runway = { x0: rx, x1: rx + TERRAIN.runwayLength };
    }
    let tx = x0 + 30;
    while (tx < x1 - 30) {
      island.trees.push({ x: tx, h: random.range(16, 30) });
      tx += random.range(TERRAIN.treeEveryMin, TERRAIN.treeEveryMax);
    }
    if (random.chance(0.6)) {
      island.houses.push({ x: x0 + random.range(60, Math.max(61, width - 120)), w: random.range(36, 54) });
    }
    islands.push(island);
    x = x1;
    placed += 1;
    if (placed > 40) break;
  }
  for (let i = 0; i < 26; i += 1) {
    clouds.push({
      x: random.range(0, 24000),
      y: random.range(60, 300),
      scale: random.range(0.7, 1.9),
      speed: random.range(2, 7),
    });
  }

  function islandAt(px) {
    for (let i = 0; i < islands.length; i += 1) {
      if (px >= islands[i].x0 && px <= islands[i].x1) return islands[i];
    }
    return null;
  }

  /** Height of the ground in metres at world x (0 is the sea). */
  function groundHeight(px) {
    const island = islandAt(px);
    if (!island) return 0;
    if (island.runway && px >= island.runway.x0 && px <= island.runway.x1) return island.peak * 0.55;
    const t = (px - island.x0) / (island.x1 - island.x0);
    const edge = Math.min(smooth(t / 0.12), smooth((1 - t) / 0.12), 1);
    return island.peak * (0.25 + 0.75 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)))) * edge;
  }

  /** The runway segment under world x, or null. */
  function runwayAt(px) {
    const island = islandAt(px);
    if (!island || !island.runway) return null;
    if (px >= island.runway.x0 && px <= island.runway.x1) return island.runway;
    return null;
  }

  return {
    islands,
    clouds,
    groundHeight,
    runwayAt,
    islandAt,
    /** Where home base's runway ends: the take-off point. */
    homeRunwayEnd: islands[0].runway.x1,
  };
}
