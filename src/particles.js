/* ============================================================================
 * NIGHTFALL: The Last Hunter — Particle & Atmospheric Effects System
 * File: src/particles.js
 *
 * Computer Graphics Concept — Particle System:
 * A particle system simulates complex natural phenomena (blood spray, fire,
 * smoke, wood splinters, gunsmoke, floating leaves, and mist) using collections
 * of simple lightweight objects. Every frame, each particle updates its:
 *   position += velocity * dt
 *   velocity *= drag (air resistance)
 *   age += dt
 * And fades out smoothly as (age / life) approaches 1.0, then gets removed.
 * ============================================================================ */

class ParticleSystem {
  constructor(worldWidth, worldHeight) {
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;

    this.particles = [];
    this.pelletTrails = [];
    this.bloodStains = [];
    this.muzzleFlashes = [];
    this.shockwaves = [];

    // Ambient jungle atmosphere
    this.leaves = [];
    this.fogClouds = [];

    this._initAtmosphere();
  }

  _initAtmosphere() {
    this.leaves.length = 0;
    this.fogClouds.length = 0;

    // 75 floating jungle leaves drifting across the 2200x2200 world
    for (let i = 0; i < 75; i++) {
      this.leaves.push({
        x: Math.random() * this.worldWidth,
        y: Math.random() * this.worldHeight,
        vx: Utils.randRange(8, 22),
        vy: Utils.randRange(5, 16),
        size: Utils.randRange(3.2, 6.0),
        angle: Math.random() * Math.PI * 2,
        spin: Utils.randRange(-1.8, 1.8),
        swayPhase: Math.random() * Math.PI * 2,
        color: Utils.chance(0.5) ? '#1f4928' : '#2c5b30',
        alpha: Utils.randRange(0.35, 0.68)
      });
    }

    // 26 soft drifting jungle fog banks
    for (let i = 0; i < 26; i++) {
      this.fogClouds.push({
        x: Math.random() * this.worldWidth,
        y: Math.random() * this.worldHeight,
        vx: Utils.randRange(5, 13) * (Utils.chance(0.5) ? 1 : -1),
        vy: Utils.randRange(-4, 6),
        radius: Utils.randRange(140, 270),
        alpha: Utils.randRange(0.035, 0.075)
      });
    }
  }

  reset() {
    this.particles.length = 0;
    this.pelletTrails.length = 0;
    this.bloodStains.length = 0;
    this.muzzleFlashes.length = 0;
    this.shockwaves.length = 0;
  }

  /**
   * Spawns a shotgun pellet tracer line from (x1, y1) to (x2, y2).
   */
  addPelletTrail(x1, y1, x2, y2, hitSomething = false) {
    this.pelletTrails.push({
      x1,
      y1,
      x2,
      y2,
      age: 0,
      life: 0.11,
      hitSomething
    });

    if (hitSomething) {
      // Tiny impact spark
      for (let i = 0; i < 2; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = Utils.randRange(35, 95);
        this.particles.push({
          x: x2,
          y: y2,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: Utils.randRange(1.4, 2.5),
          endSize: 0.2,
          color: '#ffe29a',
          alpha: 0.9,
          drag: 5.5,
          age: 0,
          life: Utils.randRange(0.08, 0.16),
          glow: true
        });
      }
    }
  }

  /**
   * Spawns bright muzzle flash cone + gunsmoke puffs at shotgun barrel tip.
   */
  spawnMuzzleFlash(x, y, angle) {
    this.muzzleFlashes.push({
      x,
      y,
      angle,
      age: 0,
      life: 0.075
    });

    // Gunsmoke & hot embers
    for (let i = 0; i < 9; i++) {
      const spread = angle + Utils.randRange(-0.45, 0.45);
      const isEmber = i < 5;
      const spd = isEmber ? Utils.randRange(130, 260) : Utils.randRange(30, 85);
      this.particles.push({
        x,
        y,
        vx: Math.cos(spread) * spd,
        vy: Math.sin(spread) * spd,
        size: isEmber ? Utils.randRange(1.8, 3.2) : Utils.randRange(4, 8),
        endSize: isEmber ? 0.3 : 14,
        color: isEmber ? '#ffcc66' : 'rgba(165, 175, 168, 0.45)',
        alpha: isEmber ? 0.95 : 0.38,
        drag: isEmber ? 6.0 : 2.8,
        age: 0,
        life: isEmber ? Utils.randRange(0.09, 0.18) : Utils.randRange(0.28, 0.48),
        glow: isEmber
      });
    }
  }

  /**
   * Spawns directional blood splatter droplets and persistent floor stains.
   */
  spawnBlood(x, y, dirAngle, count = 10, heavy = false) {
    for (let i = 0; i < count; i++) {
      const ang = dirAngle + Utils.randRange(-0.65, 0.65);
      const spd = Utils.randRange(45, heavy ? 220 : 165);
      const shade = Utils.randInt(95, 175);
      this.particles.push({
        x: x + Utils.randRange(-4, 4),
        y: y + Utils.randRange(-4, 4),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: Utils.randRange(2.0, heavy ? 5.2 : 4.0),
        endSize: Utils.randRange(0.6, 1.5),
        color: `rgb(${shade}, 12, 18)`,
        alpha: 0.92,
        drag: 5.2,
        age: 0,
        life: Utils.randRange(0.20, 0.45),
        glow: false
      });
    }

    // Add 1-2 dark ground blood decals (capped at 160 decals for crisp 60 FPS)
    const stainCount = heavy ? 3 : 1;
    for (let s = 0; s < stainCount; s++) {
      if (this.bloodStains.length > 160) {
        this.bloodStains.shift();
      }
      const dist = Utils.randRange(2, 18);
      const ang = dirAngle + Utils.randRange(-0.5, 0.5);
      this.bloodStains.push({
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist,
        rx: Utils.randRange(4, heavy ? 13 : 9),
        ry: Utils.randRange(3, heavy ? 10 : 7),
        angle: Math.random() * Math.PI * 2,
        alpha: Utils.randRange(0.45, 0.72)
      });
    }
  }

  /**
   * Spawns foliage burst when a Bush Ambusher leaps out of a bush.
   */
  spawnBushBurst(x, y) {
    for (let i = 0; i < 16; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = Utils.randRange(40, 145);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: Utils.randRange(3, 5.5),
        endSize: 1.5,
        color: Utils.chance(0.5) ? '#2b6a34' : '#3e843c',
        alpha: 0.9,
        drag: 3.8,
        age: 0,
        life: Utils.randRange(0.35, 0.65),
        glow: false
      });
    }
  }

  /**
   * Spawns wood splinters & dust when a Brute smashes a breakable fallen log.
   */
  spawnWoodSplinters(x, y) {
    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = Utils.randRange(50, 190);
      this.particles.push({
        x: x + Utils.randRange(-14, 14),
        y: y + Utils.randRange(-14, 14),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: Utils.randRange(2.5, 5.5),
        endSize: 1.2,
        color: Utils.chance(0.5) ? '#7c5333' : '#a17148',
        alpha: 0.95,
        drag: 4.2,
        age: 0,
        life: Utils.randRange(0.35, 0.70),
        glow: false
      });
    }
  }

  /**
   * Spawns massive fireball, dark smoke, sparks, and blast ring for Explosive Barrels!
   */
  spawnExplosion(x, y, radius = 180) {
    this.shockwaves.push({
      x,
      y,
      maxRadius: radius,
      age: 0,
      life: 0.38
    });

    // Core fireballs
    for (let i = 0; i < 38; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = Utils.randRange(30, 290);
      const colors = ['#fff2a6', '#ffae34', '#ff591e', '#c92a14'];
      const col = colors[Math.min(colors.length - 1, Math.floor((spd / 300) * colors.length))];
      this.particles.push({
        x: x + Utils.randRange(-8, 8),
        y: y + Utils.randRange(-8, 8),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: Utils.randRange(8, 22),
        endSize: Utils.randRange(2, 6),
        color: col,
        alpha: 0.95,
        drag: 3.4,
        age: 0,
        life: Utils.randRange(0.28, 0.68),
        glow: true
      });
    }

    // Flying sparks
    for (let i = 0; i < 26; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = Utils.randRange(160, 410);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: Utils.randRange(2.0, 3.6),
        endSize: 0.4,
        color: '#ffd97d',
        alpha: 1.0,
        drag: 2.6,
        age: 0,
        life: Utils.randRange(0.35, 0.80),
        glow: true
      });
    }

    // Billowing dark smoke plumes
    for (let i = 0; i < 18; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = Utils.randRange(20, 110);
      this.particles.push({
        x: x + Utils.randRange(-12, 12),
        y: y + Utils.randRange(-12, 12),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: Utils.randRange(12, 22),
        endSize: Utils.randRange(28, 44),
        color: '#1b1d1b',
        alpha: 0.58,
        drag: 2.0,
        age: 0,
        life: Utils.randRange(0.65, 1.25),
        glow: false
      });
    }
  }

  update(dt) {
    // Update active particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        continue;
      }
      const dampFactor = Math.exp(-p.drag * dt);
      p.vx *= dampFactor;
      p.vy *= dampFactor;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // Update shotgun pellet trails
    for (let i = this.pelletTrails.length - 1; i >= 0; i--) {
      const tr = this.pelletTrails[i];
      tr.age += dt;
      if (tr.age >= tr.life) {
        this.pelletTrails.splice(i, 1);
      }
    }

    // Update muzzle flashes
    for (let i = this.muzzleFlashes.length - 1; i >= 0; i--) {
      this.muzzleFlashes[i].age += dt;
      if (this.muzzleFlashes[i].age >= this.muzzleFlashes[i].life) {
        this.muzzleFlashes.splice(i, 1);
      }
    }

    // Update explosion shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      this.shockwaves[i].age += dt;
      if (this.shockwaves[i].age >= this.shockwaves[i].life) {
        this.shockwaves.splice(i, 1);
      }
    }

    // Update floating jungle leaves (wrap around world borders)
    for (let i = 0; i < this.leaves.length; i++) {
      const lf = this.leaves[i];
      lf.swayPhase += dt * 2.1;
      lf.angle += lf.spin * dt;
      lf.x += (lf.vx + Math.sin(lf.swayPhase) * 10) * dt;
      lf.y += (lf.vy + Math.cos(lf.swayPhase * 0.8) * 6) * dt;

      if (lf.x > this.worldWidth + 20) lf.x = -20;
      if (lf.x < -20) lf.x = this.worldWidth + 20;
      if (lf.y > this.worldHeight + 20) lf.y = -20;
      if (lf.y < -20) lf.y = this.worldHeight + 20;
    }

    // Update drifting jungle fog
    for (let i = 0; i < this.fogClouds.length; i++) {
      const fg = this.fogClouds[i];
      fg.x += fg.vx * dt;
      fg.y += fg.vy * dt;

      if (fg.x > this.worldWidth + fg.radius) fg.x = -fg.radius;
      if (fg.x < -fg.radius) fg.x = this.worldWidth + fg.radius;
      if (fg.y > this.worldHeight + fg.radius) fg.y = -fg.radius;
      if (fg.y < -fg.radius) fg.y = this.worldHeight + fg.radius;
    }
  }

  /**
   * Draws blood stains on the jungle floor (underneath characters).
   */
  drawGroundDecals(ctx, camera) {
    for (let i = 0; i < this.bloodStains.length; i++) {
      const st = this.bloodStains[i];
      if (!camera.isVisible(st.x, st.y, 20)) continue;

      ctx.save();
      ctx.globalAlpha = st.alpha;
      ctx.fillStyle = '#3b070b';
      ctx.beginPath();
      ctx.ellipse(st.x, st.y, st.rx, st.ry, st.angle, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /**
   * Draws combat particles, pellet trails, muzzle flashes, and shockwaves.
   */
  drawCombatEffects(ctx, camera) {
    // 1. Shotgun pellet trails
    for (let i = 0; i < this.pelletTrails.length; i++) {
      const tr = this.pelletTrails[i];
      const t = 1 - tr.age / tr.life;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 236, 175, ${t * 0.65})`;
      ctx.lineWidth = 1.6 * t + 0.4;
      ctx.beginPath();
      ctx.moveTo(tr.x1, tr.y1);
      ctx.lineTo(tr.x2, tr.y2);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Explosion shockwave rings
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      const p = sw.age / sw.life;
      const r = sw.maxRadius * (1 - Math.pow(1 - p, 3));
      ctx.save();
      ctx.strokeStyle = `rgba(255, 175, 75, ${(1 - p) * 0.78})`;
      ctx.lineWidth = (1 - p) * 8 + 1.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Active particles
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!camera.isVisible(p.x, p.y, 50)) continue;

      const progress = p.age / p.life;
      const sz = Math.max(0.2, Utils.lerp(p.size, p.endSize, progress));
      const alpha = p.alpha * (1 - progress);

      ctx.save();
      if (p.glow) {
        ctx.globalCompositeOperation = 'lighter';
      }
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, sz, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Shotgun muzzle flashes
    for (let i = 0; i < this.muzzleFlashes.length; i++) {
      const mf = this.muzzleFlashes[i];
      const k = 1 - mf.age / mf.life;

      ctx.save();
      ctx.translate(mf.x, mf.y);
      ctx.rotate(mf.angle);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = k;

      // Outer orange flame spikes
      ctx.fillStyle = '#ff9838';
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(26 * k + 8, 0);
      ctx.lineTo(10, 6);
      ctx.lineTo(18 * k + 4, 11);
      ctx.lineTo(2, 4);
      ctx.lineTo(2, -4);
      ctx.lineTo(18 * k + 4, -11);
      ctx.lineTo(10, -6);
      ctx.closePath();
      ctx.fill();

      // White-hot core
      ctx.fillStyle = '#fff9d6';
      ctx.beginPath();
      ctx.ellipse(7, 0, 9 * k + 2, 4.2 * k + 1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /**
   * Draws floating leaves and soft jungle mist above the tree canopy.
   */
  drawAtmosphere(ctx, camera) {
    // Soft fog clouds
    for (let i = 0; i < this.fogClouds.length; i++) {
      const fg = this.fogClouds[i];
      if (!camera.isVisible(fg.x, fg.y, fg.radius)) continue;

      const grad = ctx.createRadialGradient(fg.x, fg.y, fg.radius * 0.1, fg.x, fg.y, fg.radius);
      grad.addColorStop(0, `rgba(145, 195, 165, ${fg.alpha})`);
      grad.addColorStop(1, 'rgba(20, 45, 32, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fg.x, fg.y, fg.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating jungle leaves
    for (let i = 0; i < this.leaves.length; i++) {
      const lf = this.leaves[i];
      if (!camera.isVisible(lf.x, lf.y, 16)) continue;

      ctx.save();
      ctx.translate(lf.x, lf.y);
      ctx.rotate(lf.angle);
      ctx.globalAlpha = lf.alpha;
      ctx.fillStyle = lf.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, lf.size, lf.size * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

window.ParticleSystem = ParticleSystem;
