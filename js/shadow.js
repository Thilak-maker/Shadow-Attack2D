window.ShadowSystem = (function () {
  const Config = window.GameConfig;

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpAngle(a, b, t) {
    let delta = b - a;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    return a + delta * t;
  }

  function create() {
    let cfg = { ...Config.SHADOW, strictEnergy: true, maxCasts: null };

    let energy = cfg.maxEnergy;
    let cooldown = 0;
    let castsUsed = 0;
    let recordClock = 0;
    let lastSampleTime = -Infinity;

    // Rolling buffer of recent player movement samples
    let recordedPath = [];

    // Active replaying shadow state (null when inactive)
    let activeShadow = null;

    // Visual effects: purple bursts and spectral wisps
    let particles = [];
    let shockwaves = [];

    function configure(overrides) {
      cfg = {
        ...Config.SHADOW,
        strictEnergy: true,
        maxCasts: null,
        ...(overrides || {}),
      };
      reset();
    }

    function spawnBurst(x, y, count, speedMin, speedMax, color, life) {
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 2 + Math.random() * 3.5,
          life,
          maxLife: life,
          color,
        });
      }
    }

    function spawnShockwave(x, y, maxRadius, color) {
      shockwaves.push({
        x,
        y,
        radius: 10,
        maxRadius,
        life: 0.42,
        maxLife: 0.42,
        color,
      });
    }

    function reset() {
      energy = cfg.maxEnergy;
      cooldown = 0;
      castsUsed = 0;
      recordClock = 0;
      lastSampleTime = -Infinity;
      recordedPath = [];
      activeShadow = null;
      particles = [];
      shockwaves = [];
    }

    function recordPlayer(dt, playerState) {
      recordClock += dt;

      if (recordClock - lastSampleTime >= cfg.sampleInterval) {
        lastSampleTime = recordClock;
        recordedPath.push({
          x: playerState.x,
          y: playerState.y,
          facingAngle: playerState.facingAngle,
          t: recordClock,
        });
      }

      // Trim samples older than the recording window
      const cutoff = recordClock - cfg.recordDuration;
      while (recordedPath.length > 1 && recordedPath[0].t < cutoff) {
        recordedPath.shift();
      }
    }

    function hasMeaningfulPath() {
      if (recordedPath.length < 2) return false;
      const first = recordedPath[0];
      const last = recordedPath[recordedPath.length - 1];
      return Math.hypot(last.x - first.x, last.y - first.y) >= 4 || recordedPath.length >= 4;
    }

    function hasCastsRemaining() {
      return cfg.maxCasts === null || castsUsed < cfg.maxCasts;
    }

    function canActivate() {
      return (
        cooldown <= 0 &&
        energy >= cfg.energyCost &&
        hasCastsRemaining() &&
        hasMeaningfulPath()
      );
    }

    function activate() {
      if (!canActivate()) {
        return false;
      }

      // Snapshot recorded path normalized to start at t = 0
      const startTime = recordedPath[0].t;
      const snapshot = recordedPath.map((sample) => ({
        x: sample.x,
        y: sample.y,
        facingAngle: sample.facingAngle,
        t: sample.t - startTime,
      }));
      const pathDuration = snapshot[snapshot.length - 1].t;
      const maxLifetime = Math.min(cfg.lifetime, Math.max(0.45, pathDuration));

      energy = Math.max(0, energy - cfg.energyCost);
      cooldown = cfg.cooldown;
      castsUsed += 1;

      activeShadow = {
        path: snapshot,
        pathDuration: Math.max(pathDuration, 0.001),
        elapsed: 0,
        lifetime: maxLifetime,
        x: snapshot[0].x,
        y: snapshot[0].y,
        facingAngle: snapshot[0].facingAngle,
        radius: cfg.radius,
        hitRadius: cfg.radius + cfg.hitRadiusBonus,
        trail: [],
      };

      spawnShockwave(activeShadow.x, activeShadow.y, 68, "rgba(192, 132, 252, 0.9)");
      spawnBurst(activeShadow.x, activeShadow.y, 18, 40, 150, "#c084fc", 0.45);
      return true;
    }

    function samplePathAt(path, targetTime) {
      if (targetTime <= path[0].t) {
        return path[0];
      }
      const last = path[path.length - 1];
      if (targetTime >= last.t) {
        return last;
      }

      for (let i = 0; i < path.length - 1; i += 1) {
        const a = path[i];
        const b = path[i + 1];
        if (targetTime >= a.t && targetTime <= b.t) {
          const span = Math.max(b.t - a.t, 0.0001);
          const alpha = (targetTime - a.t) / span;
          return {
            x: lerp(a.x, b.x, alpha),
            y: lerp(a.y, b.y, alpha),
            facingAngle: lerpAngle(a.facingAngle, b.facingAngle, alpha),
          };
        }
      }
      return last;
    }

    function updateEffects(dt) {
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.18, dt);
        p.vy *= Math.pow(0.18, dt);
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
        }
      }

      for (let i = shockwaves.length - 1; i >= 0; i -= 1) {
        const s = shockwaves[i];
        s.life -= dt;
        const progress = 1 - Math.max(0, s.life / s.maxLife);
        s.radius = lerp(10, s.maxRadius, progress);
        if (s.life <= 0) {
          shockwaves.splice(i, 1);
        }
      }
    }

    function update(dt, playerState) {
      // Regenerate energy and tick down cooldown
      energy = Math.min(cfg.maxEnergy, energy + cfg.energyRegen * dt);
      if (cooldown > 0) {
        cooldown = Math.max(0, cooldown - dt);
      }

      if (playerState) {
        recordPlayer(dt, playerState);
      }

      if (activeShadow) {
        activeShadow.elapsed += dt;
        const progress = Math.min(1, activeShadow.elapsed / activeShadow.lifetime);
        const sampleTime = progress * activeShadow.pathDuration;
        const pose = samplePathAt(activeShadow.path, sampleTime);

        activeShadow.x = pose.x;
        activeShadow.y = pose.y;
        activeShadow.facingAngle = pose.facingAngle;

        activeShadow.trail.push({
          x: activeShadow.x,
          y: activeShadow.y,
          life: 0.28,
          maxLife: 0.28,
        });
        if (activeShadow.trail.length > 16) {
          activeShadow.trail.shift();
        }

        // Emit subtle trailing purple sparks
        if (Math.random() < 0.65) {
          particles.push({
            x: activeShadow.x + (Math.random() - 0.5) * 14,
            y: activeShadow.y + (Math.random() - 0.5) * 14,
            vx: (Math.random() - 0.5) * 35,
            vy: -12 - Math.random() * 28,
            radius: 1.5 + Math.random() * 2.2,
            life: 0.34,
            maxLife: 0.34,
            color: Math.random() > 0.5 ? "#d8b4fe" : "#9333ea",
          });
        }

        for (let i = activeShadow.trail.length - 1; i >= 0; i -= 1) {
          activeShadow.trail[i].life -= dt;
          if (activeShadow.trail[i].life <= 0) {
            activeShadow.trail.splice(i, 1);
          }
        }

        if (activeShadow.elapsed >= activeShadow.lifetime) {
          spawnShockwave(activeShadow.x, activeShadow.y, 52, "rgba(168, 85, 247, 0.7)");
          spawnBurst(activeShadow.x, activeShadow.y, 14, 25, 110, "#a855f7", 0.38);
          activeShadow = null;
        }
      }

      updateEffects(dt);
    }

    function renderPathPreview(ctx, time) {
      // Faint spectral thread showing the player's currently recorded path
      if (recordedPath.length >= 2) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(recordedPath[0].x, recordedPath[0].y);
        for (let i = 1; i < recordedPath.length; i += 1) {
          ctx.lineTo(recordedPath[i].x, recordedPath[i].y);
        }
        ctx.strokeStyle = canActivate()
          ? "rgba(168, 85, 247, 0.24)"
          : "rgba(120, 92, 160, 0.14)";
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.setLineDash([8, 10]);
        ctx.lineDashOffset = -time * 28;
        ctx.stroke();

        // Origin marker for where the shadow will spawn
        const start = recordedPath[0];
        ctx.setLineDash([]);
        ctx.fillStyle = canActivate()
          ? "rgba(192, 132, 252, 0.42)"
          : "rgba(120, 92, 160, 0.22)";
        ctx.beginPath();
        ctx.arc(start.x, start.y, 5 + Math.sin(time * 5) * 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Brighter purple replay path while the Shadow is active
      if (activeShadow && activeShadow.path.length >= 2) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(activeShadow.path[0].x, activeShadow.path[0].y);
        for (let i = 1; i < activeShadow.path.length; i += 1) {
          ctx.lineTo(activeShadow.path[i].x, activeShadow.path[i].y);
        }
        ctx.strokeStyle = "rgba(168, 85, 247, 0.42)";
        ctx.lineWidth = 7;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.shadowColor = "#a855f7";
        ctx.shadowBlur = 14;
        ctx.stroke();

        ctx.strokeStyle = "rgba(233, 213, 255, 0.65)";
        ctx.lineWidth = 2;
        ctx.shadowBlur = 0;
        ctx.stroke();
        ctx.restore();
      }
    }

    function renderActiveShadow(ctx, time) {
      if (!activeShadow) return;

      const remaining = Math.max(0, activeShadow.lifetime - activeShadow.elapsed);
      const lifeRatio = remaining / activeShadow.lifetime;
      const fadeIn = Math.min(1, activeShadow.elapsed / 0.14);
      const fadeOut = Math.min(1, remaining / 0.28);
      const alpha = fadeIn * fadeOut;

      // Afterimage wisps
      for (const wisp of activeShadow.trail) {
        const t = wisp.life / wisp.maxLife;
        ctx.fillStyle = `rgba(168, 85, 247, ${0.32 * t * alpha})`;
        ctx.beginPath();
        ctx.arc(wisp.x, wisp.y, activeShadow.radius * (0.45 + 0.5 * t), 0, Math.PI * 2);
        ctx.fill();
      }

      // Large glowing purple ambient aura
      const auraRadius = 56 + Math.sin(time * 10) * 6;
      const aura = ctx.createRadialGradient(
        activeShadow.x,
        activeShadow.y,
        4,
        activeShadow.x,
        activeShadow.y,
        auraRadius
      );
      aura.addColorStop(0, `rgba(216, 180, 254, ${0.42 * alpha})`);
      aura.addColorStop(0.45, `rgba(147, 51, 234, ${0.28 * alpha})`);
      aura.addColorStop(1, "rgba(88, 28, 135, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(activeShadow.x, activeShadow.y, auraRadius, 0, Math.PI * 2);
      ctx.fill();

      // Remaining lifetime ring around the shadow
      ctx.save();
      ctx.strokeStyle = `rgba(216, 180, 254, ${0.72 * alpha})`;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = "#c084fc";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(
        activeShadow.x,
        activeShadow.y,
        activeShadow.radius + 9,
        -Math.PI * 0.5,
        -Math.PI * 0.5 + Math.PI * 2 * lifeRatio
      );
      ctx.stroke();
      ctx.restore();

      // Shadow silhouette body
      ctx.save();
      ctx.globalAlpha = 0.9 * alpha;
      ctx.translate(activeShadow.x, activeShadow.y);
      ctx.rotate(activeShadow.facingAngle);
      ctx.shadowColor = "#a855f7";
      ctx.shadowBlur = 22;

      // Spectral cloak
      const flutter = Math.sin(time * 14) * 5;
      ctx.fillStyle = Config.COLORS.shadowBody;
      ctx.strokeStyle = Config.COLORS.shadowEdge;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(4, -14);
      ctx.quadraticCurveTo(-18, -16, -28, -7 + flutter * 0.6);
      ctx.quadraticCurveTo(-18, 0, -28, 7 + flutter * 0.6);
      ctx.quadraticCurveTo(-18, 16, 4, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Shoulders
      ctx.fillStyle = "#5b21b6";
      ctx.strokeStyle = "#e9d5ff";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hood
      ctx.fillStyle = "#2e1065";
      ctx.strokeStyle = Config.COLORS.shadowCore;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(3, 0, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing violet eyes
      ctx.fillStyle = "#f5d0fe";
      ctx.shadowColor = "#e879f9";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(9, -3.5, 2.2, 0, Math.PI * 2);
      ctx.arc(9, 3.5, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Spectral blade
      ctx.strokeStyle = "#f0abfc";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(10, 11);
      ctx.lineTo(25, 8);
      ctx.stroke();

      ctx.restore();
    }

    function renderEffects(ctx) {
      for (const s of shockwaves) {
        const alpha = Math.max(0, s.life / s.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 3 * alpha + 1;
        ctx.shadowColor = "#a855f7";
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (const p of particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    function getActiveShadow() {
      return activeShadow;
    }

    function isExhausted() {
      return cfg.maxCasts !== null && castsUsed >= cfg.maxCasts && !activeShadow;
    }

    function getHudState() {
      return {
        energy,
        maxEnergy: cfg.maxEnergy,
        energyCost: cfg.energyCost,
        cooldown,
        maxCooldown: cfg.cooldown,
        strictEnergy: Boolean(cfg.strictEnergy),
        castsUsed,
        maxCasts: cfg.maxCasts,
        castsRemaining: cfg.maxCasts === null ? null : Math.max(0, cfg.maxCasts - castsUsed),
        exhausted: isExhausted(),
        active: Boolean(activeShadow),
        lifetimeRatio: activeShadow
          ? Math.max(0, (activeShadow.lifetime - activeShadow.elapsed) / activeShadow.lifetime)
          : 0,
        ready: canActivate(),
        hasPath: hasMeaningfulPath(),
      };
    }

    return {
      configure,
      reset,
      activate,
      update,
      renderPathPreview,
      renderActiveShadow,
      renderEffects,
      getActiveShadow,
      getHudState,
      isExhausted,
      spawnShockwave,
      spawnBurst,
      // Exposed for deterministic testing
      _getRecordedPath: () => recordedPath,
      _getEnergy: () => energy,
      _getCooldown: () => cooldown,
      _getCastsUsed: () => castsUsed,
    };
  }

  return { create };
})();
