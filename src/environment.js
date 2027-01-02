/* ============================================================================
 * NIGHTFALL: The Last Hunter — Interactive Jungle Environment
 * File: src/environment.js
 *
 * Implements the three environmental systems:
 *  A. Explosive Barrels (shootable, 180px blast, 100 zombie dmg, 35 hunter dmg,
 *     knockback, 1000px sound event, fire/sparks/shake, single-use crater)
 *  B. Fallen Logs (segment/capsule collision blocking hunter & zombies, does
 *     NOT block flashlight rays; selected cracked logs breakable by Brutes!)
 *  C. Fireflies (subtle slow-drifting yellow-green atmospheric particles)
 * ============================================================================ */

const ENVIRONMENT_CONFIG = {
  BARREL_COUNT: 16,
  BARREL_HIT_RADIUS: 17,
  EXPLOSION_RADIUS: 180,
  ZOMBIE_BLAST_DAMAGE: 100,
  HUNTER_BLAST_DAMAGE: 35,
  BLAST_KNOCKBACK: 410,

  LOG_COUNT: 24,
  BREAKABLE_LOG_CHANCE: 0.45,

  FIREFLY_COUNT: 62
};

class EnvironmentManager {
  constructor(worldWidth, worldHeight) {
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;

    this.barrels = [];
    this.logs = [];
    this.fireflies = [];
    this.explosionFlashes = [];

    this.logGrid = new SpatialGrid(worldWidth, worldHeight, 200);
    this._tempLogs = [];
  }

  /**
   * Generates fallen logs, explosive barrels, and fireflies while respecting
   * existing trees and keeping the central spawn clearing open.
   */
  generate(trees, spawnX, spawnY) {
    this.barrels.length = 0;
    this.logs.length = 0;
    this.fireflies.length = 0;
    this.explosionFlashes.length = 0;
    this.logGrid.clear();

    // 1. Place Fallen Logs
    let attempts = 0;
    while (this.logs.length < ENVIRONMENT_CONFIG.LOG_COUNT && attempts < 900) {
      attempts++;
      const cx = Utils.randRange(160, this.worldWidth - 160);
      const cy = Utils.randRange(160, this.worldHeight - 160);

      // Keep spawn area clear
      if (Utils.dist(cx, cy, spawnX, spawnY) < 210) continue;

      const angle = Math.random() * Math.PI * 2;
      const halfLen = Utils.randRange(44, 70);
      const radius = Utils.randRange(13, 16);

      const ax = cx - Math.cos(angle) * halfLen;
      const ay = cy - Math.sin(angle) * halfLen;
      const bx = cx + Math.cos(angle) * halfLen;
      const by = cy + Math.sin(angle) * halfLen;

      // Ensure log doesn't overlap trees or other logs
      let overlaps = false;
      for (let i = 0; i < trees.length; i++) {
        const t = trees[i];
        const pt = Utils.closestPointOnSegment(t.x, t.y, ax, ay, bx, by);
        if (Utils.dist(pt.x, pt.y, t.x, t.y) < t.trunkRadius + radius + 24) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      for (let i = 0; i < this.logs.length; i++) {
        const other = this.logs[i];
        if (Utils.dist(cx, cy, other.cx, other.cy) < halfLen + other.halfLen + 55) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      const breakable = Utils.chance(ENVIRONMENT_CONFIG.BREAKABLE_LOG_CHANCE);
      const logObj = {
        id: this.logs.length + 1,
        cx,
        cy,
        ax,
        ay,
        bx,
        by,
        angle,
        halfLen,
        radius,
        breakable,
        broken: false,
        mossSeed: Math.random() * 100
      };
      this.logs.push(logObj);
      this.logGrid.insert(logObj, cx, cy, halfLen + radius + 10);
    }

    // 2. Place Explosive Barrels at strategic clearings
    attempts = 0;
    while (this.barrels.length < ENVIRONMENT_CONFIG.BARREL_COUNT && attempts < 900) {
      attempts++;
      const x = Utils.randRange(180, this.worldWidth - 180);
      const y = Utils.randRange(180, this.worldHeight - 180);

      // Keep safe distance from exact spawn point so hunter doesn't blow self up immediately
      const spawnDist = Utils.dist(x, y, spawnX, spawnY);
      if (spawnDist < 190) continue;

      let blocked = false;
      for (let i = 0; i < trees.length; i++) {
        const t = trees[i];
        if (Utils.dist(x, y, t.x, t.y) < t.trunkRadius + ENVIRONMENT_CONFIG.BARREL_HIT_RADIUS + 20) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      for (let i = 0; i < this.logs.length; i++) {
        const lg = this.logs[i];
        const pt = Utils.closestPointOnSegment(x, y, lg.ax, lg.ay, lg.bx, lg.by);
        if (Utils.dist(x, y, pt.x, pt.y) < lg.radius + ENVIRONMENT_CONFIG.BARREL_HIT_RADIUS + 20) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      for (let i = 0; i < this.barrels.length; i++) {
        if (Utils.dist(x, y, this.barrels[i].x, this.barrels[i].y) < 155) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      this.barrels.push({
        id: this.barrels.length + 1,
        x,
        y,
        radius: ENVIRONMENT_CONFIG.BARREL_HIT_RADIUS,
        exploded: false,
        fuseTimer: -1,
        rotation: Math.random() * Math.PI * 2
      });
    }

    // 3. Spawn ambient Fireflies
    for (let i = 0; i < ENVIRONMENT_CONFIG.FIREFLY_COUNT; i++) {
      this.fireflies.push({
        x: Utils.randRange(60, this.worldWidth - 60),
        y: Utils.randRange(60, this.worldHeight - 60),
        angle: Math.random() * Math.PI * 2,
        speed: Utils.randRange(10, 24),
        turnSpeed: Utils.randRange(-1.4, 1.4),
        turnTimer: Utils.randRange(0.8, 2.6),
        pulsePhase: Math.random() * Math.PI * 2,
        pulseSpeed: Utils.randRange(2.0, 4.2),
        size: Utils.randRange(1.5, 2.5)
      });
    }
  }

  /**
   * Resolves physical collisions of a circle entity (hunter or zombie) against
   * intact fallen logs and unexploded barrels.
   * If `isBrute` is true and the log is `breakable`, the Brute smashes it!
   */
  resolveObstacles(entity, entityRadius, context = null) {
    // Check nearby fallen logs via spatial grid
    const nearbyLogs = this.logGrid.queryRadius(entity.x, entity.y, entityRadius + 95, this._tempLogs);
    for (let i = 0; i < nearbyLogs.length; i++) {
      const lg = nearbyLogs[i];
      if (lg.broken) continue;

      const closest = Utils.closestPointOnSegment(entity.x, entity.y, lg.ax, lg.ay, lg.bx, lg.by);
      const minDist = entityRadius + lg.radius;
      if (Utils.distSq(entity.x, entity.y, closest.x, closest.y) < minDist * minDist) {
        if (context && context.isBrute && lg.breakable) {
          this.breakLog(lg, context.particles, context.audio, context.camera);
        } else {
          Utils.resolveCircleStaticCircle(entity, entityRadius, closest.x, closest.y, lg.radius);
        }
      }
    }

    // Check intact explosive barrels
    for (let i = 0; i < this.barrels.length; i++) {
      const b = this.barrels[i];
      if (b.exploded) continue;
      Utils.resolveCircleStaticCircle(entity, entityRadius, b.x, b.y, b.radius);
    }
  }

  /**
   * Breaks a designated breakable fallen log when a Brute crashes into it.
   */
  breakLog(log, particles, audio, camera) {
    if (log.broken || !log.breakable) return;
    log.broken = true;
    if (particles) particles.spawnWoodSplinters(log.cx, log.cy);
    if (audio) audio.playLogBreak();
    if (camera) camera.addShake(5.5, 0.18);
  }

  /**
   * Triggers an Explosive Barrel detonation!
   * Damages & knocks back nearby zombies, damages nearby hunter, emits a
   * massive 1000px sound event, spawns fire/sparks, and shakes the camera.
   */
  detonateBarrel(barrel, gameContext) {
    if (!barrel || barrel.exploded) return;
    barrel.exploded = true;
    barrel.fuseTimer = -1;

    const { player, zombies, particles, sound, audio, camera, onZombieKilled } = gameContext;
    const blastR = ENVIRONMENT_CONFIG.EXPLOSION_RADIUS;
    const blastRSq = blastR * blastR;

    // Visual, light, camera, and audio effects
    if (particles) particles.spawnExplosion(barrel.x, barrel.y, blastR);
    if (audio) audio.playExplosion();
    if (camera) camera.addShake(15, 0.42);

    this.explosionFlashes.push({
      x: barrel.x,
      y: barrel.y,
      radius: blastR * 1.45,
      age: 0,
      life: 0.34
    });

    // Damage & knockback zombies within 180 world pixels
    if (zombies) {
      for (let i = 0; i < zombies.length; i++) {
        const z = zombies[i];
        if (!z || z.state === 'DEAD') continue;

        const dSq = Utils.distSq(barrel.x, barrel.y, z.x, z.y);
        if (dSq <= blastRSq) {
          const d = Math.sqrt(dSq);
          const falloff = Utils.clamp(1 - (d / blastR) * 0.35, 0.65, 1.0);
          const dmg = Math.round(ENVIRONMENT_CONFIG.ZOMBIE_BLAST_DAMAGE * falloff);
          const ang = Utils.angleBetween(barrel.x, barrel.y, z.x, z.y);

          const killed = z.takeDamage(
            dmg,
            ang,
            ENVIRONMENT_CONFIG.BLAST_KNOCKBACK * falloff,
            particles,
            audio
          );
          if (killed && onZombieKilled) {
            onZombieKilled(z);
          }
        }
      }
    }

    // Damage hunter if inside explosion radius
    if (player && !player.dead) {
      const pDist = Utils.dist(barrel.x, barrel.y, player.x, player.y);
      if (pDist <= blastR) {
        const ratio = Utils.clamp(1 - (pDist / blastR) * 0.45, 0.55, 1.0);
        const hDmg = Math.round(ENVIRONMENT_CONFIG.HUNTER_BLAST_DAMAGE * ratio);
        player.takeDamage(hDmg, audio, camera);
      }
    }

    // Chain-react any other intact barrel caught inside blast radius
    for (let i = 0; i < this.barrels.length; i++) {
      const other = this.barrels[i];
      if (!other.exploded && other.fuseTimer < 0) {
        if (Utils.distSq(barrel.x, barrel.y, other.x, other.y) <= blastRSq) {
          other.fuseTimer = 0.16;
        }
      }
    }

    // Emit massive 1000px sound event so nearby zombies investigate the blast
    if (sound) {
      sound.emit('EXPLOSION', barrel.x, barrel.y, zombies);
    }
  }

  update(dt, gameContext) {
    // Update chain-reaction barrel fuses
    for (let i = 0; i < this.barrels.length; i++) {
      const b = this.barrels[i];
      if (!b.exploded && b.fuseTimer >= 0) {
        b.fuseTimer -= dt;
        if (b.fuseTimer <= 0) {
          this.detonateBarrel(b, gameContext);
        }
      }
    }

    // Update explosion dynamic light flashes
    for (let i = this.explosionFlashes.length - 1; i >= 0; i--) {
      const fl = this.explosionFlashes[i];
      fl.age += dt;
      if (fl.age >= fl.life) {
        this.explosionFlashes.splice(i, 1);
      }
    }

    // Update ambient Fireflies
    for (let i = 0; i < this.fireflies.length; i++) {
      const ff = this.fireflies[i];
      ff.pulsePhase += ff.pulseSpeed * dt;
      ff.turnTimer -= dt;
      if (ff.turnTimer <= 0) {
        ff.turnSpeed = Utils.randRange(-1.8, 1.8);
        ff.turnTimer = Utils.randRange(0.9, 2.8);
      }
      ff.angle += ff.turnSpeed * dt;
      ff.x += Math.cos(ff.angle) * ff.speed * dt;
      ff.y += Math.sin(ff.angle) * ff.speed * dt;

      // Keep fireflies softly inside world bounds
      if (ff.x < 50) { ff.x = 50; ff.angle = 0; }
      if (ff.x > this.worldWidth - 50) { ff.x = this.worldWidth - 50; ff.angle = Math.PI; }
      if (ff.y < 50) { ff.y = 50; ff.angle = Math.PI * 0.5; }
      if (ff.y > this.worldHeight - 50) { ff.y = this.worldHeight - 50; ff.angle = -Math.PI * 0.5; }
    }
  }

  /**
   * Draws scorched barrel craters and shattered fallen logs on the ground layer.
   */
  drawDestroyedRemnants(ctx, camera) {
    // Destroyed barrel craters
    for (let i = 0; i < this.barrels.length; i++) {
      const b = this.barrels[i];
      if (!b.exploded || !camera.isVisible(b.x, b.y, 45)) continue;

      ctx.save();
      ctx.translate(b.x, b.y);
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
      grad.addColorStop(0, 'rgba(8, 8, 8, 0.88)');
      grad.addColorStop(0.55, 'rgba(28, 22, 18, 0.65)');
      grad.addColorStop(1, 'rgba(15, 20, 15, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.fill();

      // Bent charred metal rim scrap
      ctx.strokeStyle = '#2b2422';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(2, -1, 12, 0.3, 2.5);
      ctx.stroke();
      ctx.restore();
    }

    // Smashed fallen logs
    for (let i = 0; i < this.logs.length; i++) {
      const lg = this.logs[i];
      if (!lg.broken || !camera.isVisible(lg.cx, lg.cy, lg.halfLen + 25)) continue;

      ctx.save();
      ctx.translate(lg.cx, lg.cy);
      ctx.rotate(lg.angle);
      ctx.globalAlpha = 0.72;
      for (let s = -3; s <= 3; s++) {
        ctx.fillStyle = s % 2 === 0 ? '#4d331f' : '#3a2617';
        ctx.beginPath();
        ctx.ellipse(s * 15, (s % 2) * 5 - 2, 13, 3.5, s * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /**
   * Draws intact Fallen Logs and Explosive Barrels in the world.
   */
  drawObstacles(ctx, camera) {
    // 1. Intact Fallen Logs
    for (let i = 0; i < this.logs.length; i++) {
      const lg = this.logs[i];
      if (lg.broken || !camera.isVisible(lg.cx, lg.cy, lg.halfLen + lg.radius + 20)) continue;

      ctx.save();
      ctx.translate(lg.cx, lg.cy);
      ctx.rotate(lg.angle);

      const len = lg.halfLen;
      const r = lg.radius;

      // Ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.roundRect(-len - r + 3, -r + 4, (len + r) * 2, r * 2, r);
      ctx.fill();

      // Main bark trunk body (breakable logs look slightly drier & cracked)
      const barkFill = lg.breakable ? '#5b3d26' : '#3d291a';
      ctx.fillStyle = barkFill;
      ctx.strokeStyle = '#0c0f0b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-len - r * 0.5, -r, (len + r * 0.5) * 2, r * 2, r * 0.85);
      ctx.fill();
      ctx.stroke();

      // Wood grain ridges
      ctx.strokeStyle = lg.breakable ? '#3a2415' : '#26180e';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-len + 6, -r * 0.42);
      ctx.lineTo(len - 8, -r * 0.35);
      ctx.moveTo(-len + 12, r * 0.32);
      ctx.lineTo(len - 4, r * 0.38);
      ctx.stroke();

      // Exposed wood rings on ends
      ctx.fillStyle = '#8b6543';
      ctx.beginPath();
      ctx.ellipse(-len - r * 0.15, 0, r * 0.38, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();

      if (lg.breakable) {
        // Distinct fracture cracks indicating a Brute can smash through this log
        ctx.strokeStyle = '#1b0f08';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(-8, -r + 1);
        ctx.lineTo(2, -1);
        ctx.lineTo(-4, r - 1);
        ctx.moveTo(14, -r + 2);
        ctx.lineTo(9, 2);
        ctx.lineTo(16, r - 2);
        ctx.stroke();
      } else {
        // Lush jungle moss patches on solid logs
        ctx.fillStyle = '#254f2b';
        ctx.beginPath();
        ctx.ellipse(-len * 0.35, -r * 0.45, 14, 5, 0.1, 0, Math.PI * 2);
        ctx.ellipse(len * 0.28, r * 0.4, 16, 5.5, -0.15, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    // 2. Intact Explosive Barrels
    for (let i = 0; i < this.barrels.length; i++) {
      const b = this.barrels[i];
      if (b.exploded || !camera.isVisible(b.x, b.y, 32)) continue;

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rotation);

      // Drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
      ctx.beginPath();
      ctx.arc(3, 4, b.radius + 1, 0, Math.PI * 2);
      ctx.fill();

      // Red hazard drum body
      const grad = ctx.createRadialGradient(-4, -4, 2, 0, 0, b.radius);
      grad.addColorStop(0, '#d93829');
      grad.addColorStop(0.7, '#9e1f16');
      grad.addColorStop(1, '#59100b');

      ctx.fillStyle = grad;
      ctx.strokeStyle = '#0d0d0d';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner metallic rim ring
      ctx.strokeStyle = '#2c2523';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius - 3.5, 0, Math.PI * 2);
      ctx.stroke();

      // Yellow hazard warning diamond / stripe
      ctx.fillStyle = '#f2be35';
      ctx.beginPath();
      ctx.moveTo(0, -7.5);
      ctx.lineTo(7.5, 0);
      ctx.lineTo(0, 7.5);
      ctx.lineTo(-7.5, 0);
      ctx.closePath();
      ctx.fill();

      // Flame dot inside hazard diamond
      ctx.fillStyle = '#8c170f';
      ctx.beginPath();
      ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
      ctx.fill();

      // Drum bung caps
      ctx.fillStyle = '#3a3534';
      ctx.beginPath();
      ctx.arc(-7, -7, 2.4, 0, Math.PI * 2);
      ctx.arc(7, 6, 1.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  /**
   * Draws subtle yellow-green ambient Fireflies.
   * Rendered softly after the darkness layer so they twinkle in the jungle
   * without illuminating zombies or replacing the hunter's flashlight.
   */
  drawFireflies(ctx, camera) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < this.fireflies.length; i++) {
      const ff = this.fireflies[i];
      if (!camera.isVisible(ff.x, ff.y, 20)) continue;

      const pulse = 0.5 + 0.5 * Math.sin(ff.pulsePhase);
      const glowAlpha = 0.08 + pulse * 0.22;
      const glowRadius = 7 + pulse * 7;

      // Subtle atmospheric halo
      const grad = ctx.createRadialGradient(ff.x, ff.y, 0.5, ff.x, ff.y, glowRadius);
      grad.addColorStop(0, `rgba(210, 255, 120, ${glowAlpha * 1.3})`);
      grad.addColorStop(0.45, `rgba(165, 240, 75, ${glowAlpha * 0.55})`);
      grad.addColorStop(1, 'rgba(120, 200, 50, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ff.x, ff.y, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Tiny crisp core dot
      ctx.fillStyle = `rgba(235, 255, 175, ${0.35 + pulse * 0.55})`;
      ctx.beginPath();
      ctx.arc(ff.x, ff.y, ff.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

window.ENVIRONMENT_CONFIG = ENVIRONMENT_CONFIG;
window.EnvironmentManager = EnvironmentManager;
