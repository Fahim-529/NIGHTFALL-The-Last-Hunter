/* ============================================================================
 * NIGHTFALL: The Last Hunter — Math, Geometry, Collision & Spatial Utilities
 * File: src/utils.js
 *
 * Contains beginner-friendly explanations of key Computer Graphics & Math
 * concepts used throughout the game:
 *  - Distance calculation & Vector normalization
 *  - Dot product & Angle calculation (atan2)
 *  - Linear interpolation (lerp)
 *  - Circle-vs-circle & Circle-vs-segment (fallen log) collisions
 *  - Ray-vs-circle intersection (for flashlight ray casting & shotgun pellets)
 *  - Capsule & ellipse helpers for top-down humanoid character drawing
 *  - Uniform Spatial Grid for fast nearby-object queries
 * ============================================================================ */

const Utils = {
  /**
   * Clamps a number so it stays between min and max.
   */
  clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  },

  /**
   * Linear Interpolation (lerp):
   * Smoothly blends between value `a` and value `b` by fraction `t` (0.0 to 1.0).
   * Formula: a + (b - a) * t
   * Used for smooth camera follow, UI health/stamina bars, and damage falloff.
   */
  lerp(a, b, t) {
    return a + (b - a) * t;
  },

  /**
   * Frame-rate-independent smoothing factor for lerp:
   * Ensures smooth damping behaves identically at 30 FPS, 60 FPS, or 144 FPS.
   */
   damp(a, b, speed, dt) {
    return Utils.lerp(a, b, 1 - Math.exp(-speed * dt));
  },

  /**
   * Random float in [min, max).
   */
  randRange(min, max) {
    return min + Math.random() * (max - min);
  },

  /**
   * Random integer in [min, max] inclusive.
   */
  randInt(min, max) {
    return Math.floor(min + Math.random() * (max - min + 1));
  },

  /**
   * Returns true with probability `p` (0.0 to 1.0).
   */
  chance(p) {
    return Math.random() < p;
  },

  /**
   * Squared distance between two 2D points (x1, y1) and (x2, y2).
   * Avoids Math.sqrt() when we only need to compare against radius^2.
   */
  distSq(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return dx * dx + dy * dy;
  },

  /**
   * Euclidean Distance Calculation using the Pythagorean theorem:
   * distance = sqrt((x2 - x1)^2 + (y2 - y1)^2)
   */
  dist(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return Math.sqrt(dx * dx + dy * dy);
  },

  /**
   * Length (magnitude) of a 2D vector (vx, vy).
   */
  vecLength(vx, vy) {
    return Math.sqrt(vx * vx + vy * vy);
  },

  /**
   * Vector Normalization:
   * Divides a vector by its length so its magnitude becomes exactly 1.0
   * while preserving its direction. Prevents diagonal movement from being
   * 1.414x faster than horizontal/vertical movement.
   */
  normalize(vx, vy) {
    const len = Math.sqrt(vx * vx + vy * vy);
    if (len < 1e-8) {
      return { x: 0, y: 0, len: 0 };
    }
    return { x: vx / len, y: vy / len, len };
  },

  /**
   * 2D Dot Product:
   * dot(A, B) = ax * bx + ay * by = |A| * |B| * cos(theta)
   * Tells us how aligned two vectors are, or projects one vector onto another:
   *  - Positive: pointing roughly the same direction (< 90 degrees apart)
   *  - Zero: perpendicular (90 degrees)
   *  - Negative: pointing opposite directions (> 90 degrees apart)
   */
  dot(ax, ay, bx, by) {
    return ax * bx + ay * by;
  },

  /**
   * Angle Calculation using Math.atan2:
   * Computes the exact angle in radians (-PI to +PI) from point (x1, y1)
   * toward target point (x2, y2). Used to aim the hunter's shotgun and
   * flashlight toward the mouse cursor and orient zombies toward targets.
   */
  angleBetween(x1, y1, x2, y2) {
    return Math.atan2(y2 - y1, x2 - x1);
  },

  /**
   * Wraps any angle in radians into the [-PI, PI] range.
   */
  normalizeAngle(angle) {
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle < -Math.PI) angle += Math.PI * 2;
    return angle;
  },

  /**
   * Smoothly interpolates between two angles along the shortest arc.
   */
  lerpAngle(a, b, t) {
    const diff = Utils.normalizeAngle(b - a);
    return Utils.normalizeAngle(a + diff * t);
  },

  /**
   * Circle-versus-Circle Overlap Check:
   * Two circles overlap when the distance between their centers is smaller
   * than the sum of their radii. We compare squared values for speed.
   */
  circlesOverlap(x1, y1, r1, x2, y2, r2) {
    const minDist = r1 + r2;
    return Utils.distSq(x1, y1, x2, y2) < minDist * minDist;
  },

  /**
   * Circle-versus-Obstacle (Static Circle) Collision Resolution:
   * Pushes a moving circle (like the hunter or a zombie) out of an immovable
   * circular obstacle (like a tree trunk).
   * Returns true if a collision occurred and `mover` (with .x, .y) was pushed.
   */
  resolveCircleStaticCircle(mover, moverRadius, obsX, obsY, obsRadius) {
    const dx = mover.x - obsX;
    const dy = mover.y - obsY;
    const minDist = moverRadius + obsRadius;
    const dSq = dx * dx + dy * dy;

    if (dSq >= minDist * minDist) return false;

    const d = Math.sqrt(dSq);
    if (d < 1e-6) {
      // Exact overlap fallback: push along +X
      mover.x = obsX + minDist;
      return true;
    }

    const overlap = minDist - d;
    mover.x += (dx / d) * overlap;
    mover.y += (dy / d) * overlap;
    return true;
  },

  /**
   * Circle-versus-Circle Separation (Two Movable Entities):
   * Pushes two zombies apart based on their relative weights so they never stack.
   * A heavy Brute has low `shareA` so smaller zombies get pushed aside!
   */
  resolveDynamicCircles(a, rA, weightA, b, rB, weightB) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const minDist = rA + rB;
    const dSq = dx * dx + dy * dy;

    if (dSq >= minDist * minDist) return false;

    const d = Math.sqrt(dSq);
    const nx = d > 1e-5 ? dx / d : Math.cos(a.id || 0);
    const ny = d > 1e-5 ? dy / d : Math.sin(a.id || 0);
    const overlap = minDist - (d > 1e-5 ? d : 0);

    const totalWeight = weightA + weightB;
    // Heavier entity moves less, lighter entity gets shoved more
    const moveA = overlap * (weightB / totalWeight);
    const moveB = overlap * (weightA / totalWeight);

    a.x -= nx * moveA;
    a.y -= ny * moveA;
    b.x += nx * moveB;
    b.y += ny * moveB;
    return true;
  },

  /**
   * Closest Point on a Line Segment AB to Point P:
   * Uses dot-product projection clamped to [0, 1] along segment AB.
   * Essential for fallen-log (capsule) collision detection!
   */
  closestPointOnSegment(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 1e-8) {
      return { x: ax, y: ay, t: 0 };
    }
    // Project vector AP onto AB using dot product
    let t = ((px - ax) * abx + (py - ay) * aby) / lenSq;
    t = Utils.clamp(t, 0, 1);
    return {
      x: ax + abx * t,
      y: ay + aby * t,
      t
    };
  },

  /**
   * Circle-versus-Fallen-Log (Capsule / Line Segment) Collision Resolution:
   * A fallen log is a line segment from (ax, ay) to (bx, by) with thickness `segRadius`.
   * We find the closest point on the segment to the moving circle's center,
   * then resolve it just like a circle-vs-circle pushout!
   */
  resolveCircleSegment(mover, moverRadius, ax, ay, bx, by, segRadius) {
    const closest = Utils.closestPointOnSegment(mover.x, mover.y, ax, ay, bx, by);
    return Utils.resolveCircleStaticCircle(mover, moverRadius, closest.x, closest.y, segRadius);
  },

  /**
   * Ray-versus-Circle Intersection:
   * Casts a ray starting at origin (ox, oy) in normalized unit direction (dx, dy)
   * up to `maxDist`, testing intersection against a circle at (cx, cy) with `radius`.
   *
   * Step-by-step Computer Graphics Math:
   *  1. Vector OC from ray origin O to circle center C: (cx - ox, cy - oy).
   *  2. Dot product projection: proj = dot(OC, D).
   *     This gives the distance along the ray to the point closest to the circle center.
   *  3. Perpendicular distance squared from circle center to the ray line:
   *     perpDistSq = |OC|^2 - proj^2  (Pythagorean theorem).
   *  4. If perpDistSq > radius^2, the ray misses the circle completely.
   *  5. Entry-point calculation:
   *     halfChord = sqrt(radius^2 - perpDistSq)
   *     entryDist = proj - halfChord
   *
   * Returns the distance `t` along the ray to the hit point, or `null` if no hit.
   */
  rayCircleIntersect(ox, oy, dx, dy, cx, cy, radius, maxDist) {
    const ocX = cx - ox;
    const ocY = cy - oy;
    const rSq = radius * radius;
    const ocLenSq = ocX * ocX + ocY * ocY;

    // If ray starts inside the circle, return small positive hit distance
    if (ocLenSq < rSq) {
      return 0;
    }

    // 1. Dot product projection onto unit ray direction (dx, dy)
    const proj = ocX * dx + ocY * dy;
    if (proj < 0) {
      // Circle is behind the ray origin
      return null;
    }

    // Quick reject if even the closest front edge is beyond maxDist
    if (proj - radius > maxDist) {
      return null;
    }

    // 2. Perpendicular distance squared from circle center to ray
    const perpDistSq = ocLenSq - proj * proj;
    if (perpDistSq > rSq) {
      return null;
    }

    // 3. Entry-point distance along the ray
    const halfChord = Math.sqrt(rSq - perpDistSq);
    const entryDist = proj - halfChord;

    if (entryDist >= 0 && entryDist <= maxDist) {
      return entryDist;
    }
    return null;
  },

  /**
   * Checks whether the straight line of sight between (x1, y1) and (x2, y2)
   * is blocked by any circle in `blockers` (such as jungle trees).
   */
  hasLineOfSight(x1, y1, x2, y2, blockers) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 1e-4) return true;

    const ux = dx / dist;
    const uy = dy / dist;

    for (let i = 0; i < blockers.length; i++) {
      const b = blockers[i];
      const hit = Utils.rayCircleIntersect(x1, y1, ux, uy, b.x, b.y, b.trunkRadius || b.radius, dist);
      if (hit !== null) {
        return false;
      }
    }
    return true;
  },

  /**
   * Draws a 2D Capsule (rounded limb segment) between (x1, y1) and (x2, y2)
   * with radius `r`, fill style, and dark outline.
   * Used to construct arms, sleeves, forearms, legs, and shoulders for humanoids.
   */
  drawCapsule(ctx, x1, y1, x2, y2, r, fillColor, outlineColor = '#070b08', lineWidth = 1.4) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const angle = Math.atan2(dy, dx);

    ctx.save();
    ctx.beginPath();
    ctx.arc(x1, y1, r, angle + Math.PI * 0.5, angle + Math.PI * 1.5);
    ctx.arc(x2, y2, r, angle - Math.PI * 0.5, angle + Math.PI * 0.5);
    ctx.closePath();
    if (fillColor) {
      ctx.fillStyle = fillColor;
      ctx.fill();
    }
    if (outlineColor && lineWidth > 0) {
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
    ctx.restore();
  },

  /**
   * Draws a rotated Ellipse at (x, y) with radii (rx, ry), rotation `angle`,
   * fill color, and optional dark outline.
   * Used to draw humanoid torsos, shoulders, heads, shoes, hands, and hats.
   */
  drawEllipse(ctx, x, y, rx, ry, angle, fillColor, outlineColor = '#070b08', lineWidth = 1.4) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    if (fillColor) {
      ctx.fillStyle = fillColor;
      ctx.fill();
    }
    if (outlineColor && lineWidth > 0) {
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
    ctx.restore();
  },

  /**
   * Adjusts an RGB color's brightness by multiplying channels by `factor`.
   * Gives each zombie subtle individual brightness variation.
   */
  scaleRGB(r, g, b, factor, alpha = 1) {
    const cr = Utils.clamp(Math.round(r * factor), 0, 255);
    const cg = Utils.clamp(Math.round(g * factor), 0, 255);
    const cb = Utils.clamp(Math.round(b * factor), 0, 255);
    return alpha < 1 ? `rgba(${cr},${cg},${cb},${alpha})` : `rgb(${cr},${cg},${cb})`;
  }
};

/**
 * ============================================================================
 * Spatial Partitioning: Uniform 2D Spatial Grid
 * Divides the 2200x2200 world into square cells (e.g. 160x160 px).
 * Instead of checking all 165 trees or dozens of zombies every time we test
 * collisions or cast 120 flashlight rays, we only query cells inside the
 * bounding box of interest!
 * ============================================================================
 */
class SpatialGrid {
  constructor(worldWidth, worldHeight, cellSize = 160) {
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;
    this.cellSize = cellSize;
    this.cols = Math.ceil(worldWidth / cellSize);
    this.rows = Math.ceil(worldHeight / cellSize);
    this.cells = new Array(this.cols * this.rows);
    for (let i = 0; i < this.cells.length; i++) {
      this.cells[i] = [];
    }
    this._queryId = 1;
  }

  clear() {
    for (let i = 0; i < this.cells.length; i++) {
      this.cells[i].length = 0;
    }
  }

  /**
   * Inserts an object covering bounding circle (x, y, radius) into all
   * overlapping grid cells.
   */
  insert(obj, x, y, radius = 0) {
    const minCol = Utils.clamp(Math.floor((x - radius) / this.cellSize), 0, this.cols - 1);
    const maxCol = Utils.clamp(Math.floor((x + radius) / this.cellSize), 0, this.cols - 1);
    const minRow = Utils.clamp(Math.floor((y - radius) / this.cellSize), 0, this.rows - 1);
    const maxRow = Utils.clamp(Math.floor((y + radius) / this.cellSize), 0, this.rows - 1);

    for (let row = minRow; row <= maxRow; row++) {
      const rowOffset = row * this.cols;
      for (let col = minCol; col <= maxCol; col++) {
        this.cells[rowOffset + col].push(obj);
      }
    }
  }

  /**
   * Returns deduplicated array of objects in cells overlapping (x, y) +/- radius.
   */
  queryRadius(x, y, radius, out = []) {
    out.length = 0;
    const qid = ++this._queryId;

    const minCol = Utils.clamp(Math.floor((x - radius) / this.cellSize), 0, this.cols - 1);
    const maxCol = Utils.clamp(Math.floor((x + radius) / this.cellSize), 0, this.cols - 1);
    const minRow = Utils.clamp(Math.floor((y - radius) / this.cellSize), 0, this.rows - 1);
    const maxRow = Utils.clamp(Math.floor((y + radius) / this.cellSize), 0, this.rows - 1);

    for (let row = minRow; row <= maxRow; row++) {
      const rowOffset = row * this.cols;
      for (let col = minCol; col <= maxCol; col++) {
        const bucket = this.cells[rowOffset + col];
        for (let i = 0; i < bucket.length; i++) {
          const item = bucket[i];
          if (item._lastQueryId !== qid) {
            item._lastQueryId = qid;
            out.push(item);
          }
        }
      }
    }
    return out;
  }
}

window.Utils = Utils;
window.SpatialGrid = SpatialGrid;
