/* ============================================================================
 * NIGHTFALL: The Last Hunter — Sound Detection & Noise Investigation System
 * File: src/sound.js
 *
 * Implements the sound-based detection system so zombies do NOT automatically
 * know the hunter's exact position. Instead, player actions and world events
 * emit sound events with configurable radii. Zombies inside the radius record
 * the sound's origin and investigate that world location!
 * ============================================================================ */

const SOUND_CONFIG = {
  SNEAK: {
    radius: 45,
    priority: 1,
    color: 'rgba(110, 235, 185, 0.14)',
    duration: 0.35
  },
  WALK: {
    radius: 100,
    priority: 2,
    color: 'rgba(160, 240, 200, 0.16)',
    duration: 0.45
  },
  SPRINT: {
    radius: 260,
    priority: 3,
    color: 'rgba(255, 210, 110, 0.20)',
    duration: 0.55
  },
  SHOTGUN: {
    radius: 850,
    priority: 5,
    color: 'rgba(255, 185, 95, 0.24)',
    duration: 0.70
  },
  SCREAM: {
    radius: 920,
    priority: 6,
    color: 'rgba(255, 65, 95, 0.42)',
    duration: 0.95
  },
  EXPLOSION: {
    radius: 1000,
    priority: 7,
    color: 'rgba(255, 120, 50, 0.36)',
    duration: 0.85
  }
};

class SoundSystem {
  constructor() {
    this.activeWaves = [];
    this.lastNoiseRadius = 0;
    this.noiseMeterDecay = 0;
  }

  reset() {
    this.activeWaves.length = 0;
    this.lastNoiseRadius = 0;
    this.noiseMeterDecay = 0;
  }

  /**
   * Emits a sound event at world position (x, y).
   * Every living zombie within `cfg.radius` receives the event and records
   * (targetX, targetY) as the last heard sound source to investigate.
   */
  emit(type, x, y, zombies, customTargetX = null, customTargetY = null) {
    const cfg = SOUND_CONFIG[type] || SOUND_CONFIG.WALK;
    const radius = cfg.radius;
    const rSq = radius * radius;

    // Track current noise level for subtle HUD / stealth feedback
    if (radius >= this.lastNoiseRadius) {
      this.lastNoiseRadius = radius;
    }

    // Store subtle expanding ring pulse
    this.activeWaves.push({
      x,
      y,
      type,
      maxRadius: radius,
      age: 0,
      duration: cfg.duration,
      color: cfg.color
    });

    // Notify zombies inside the detection circle
    const investigateX = customTargetX !== null ? customTargetX : x;
    const investigateY = customTargetY !== null ? customTargetY : y;

    if (zombies && zombies.length > 0) {
      for (let i = 0; i < zombies.length; i++) {
        const z = zombies[i];
        if (!z || z.state === 'DEAD') continue;

        const dSq = Utils.distSq(x, y, z.x, z.y);
        if (dSq <= rSq) {
          z.receiveSoundEvent({
            x: investigateX,
            y: investigateY,
            sourceX: x,
            sourceY: y,
            radius,
            priority: cfg.priority,
            type
          });
        }
      }
    }
  }

  update(dt) {
    // Smoothly decay recent noise indicator
    this.lastNoiseRadius = Math.max(0, this.lastNoiseRadius - 420 * dt);

    for (let i = this.activeWaves.length - 1; i >= 0; i--) {
      const w = this.activeWaves[i];
      w.age += dt;
      if (w.age >= w.duration) {
        this.activeWaves.splice(i, 1);
      }
    }
  }

  /**
   * Renders subtle acoustic shockwave rings (especially dramatic for Screamer
   * shrieks and Barrel explosions, and faint stealth rings near footsteps).
   */
  draw(ctx) {
    for (let i = 0; i < this.activeWaves.length; i++) {
      const w = this.activeWaves[i];
      const progress = Utils.clamp(w.age / w.duration, 0, 1);
      const easeOut = 1 - Math.pow(1 - progress, 2);

      // Keep footstep visual ring compact so it doesn't clutter the jungle,
      // while Scream & Explosion show dramatic sonic waves.
      const visualCap =
        w.type === 'SCREAM' || w.type === 'EXPLOSION'
          ? Math.min(w.maxRadius * 0.55, 360)
          : Math.min(w.maxRadius, 165);

      const currentR = Math.max(4, visualCap * easeOut);
      const alpha = (1 - progress) * (w.type === 'SCREAM' ? 0.55 : 0.22);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = w.color;
      ctx.lineWidth = w.type === 'SCREAM' ? 2.8 : 1.4;
      ctx.beginPath();
      ctx.arc(w.x, w.y, currentR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

window.SOUND_CONFIG = SOUND_CONFIG;
window.SoundSystem = SoundSystem;
