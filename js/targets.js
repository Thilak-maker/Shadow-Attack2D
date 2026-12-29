window.TargetSystem = (function () {
  const Config = window.GameConfig;

  function createDefaultTargets() {
    const cx = Config.WORLD_WIDTH * 0.5;
    const cy = Config.WORLD_HEIGHT * 0.5;
    const r = Config.TARGETS.radius;

    // Placed in clear lanes away from the 4 pillars and spawn point
    return [
      { id: "north", x: cx, y: cy - 210, radius: r, active: false, pulse: 0, playerHint: 0 },
      { id: "south", x: cx, y: cy + 210, radius: r, active: false, pulse: 0, playerHint: 0 },
      { id: "west", x: cx - 445, y: cy, radius: r, active: false, pulse: 0, playerHint: 0 },
      { id: "east", x: cx + 445, y: cy, radius: r, active: false, pulse: 0, playerHint: 0 },
    ];
  }

  function create() {
    let targets = createDefaultTargets();
    let burstEffects = [];

    function reset() {
      targets = createDefaultTargets();
      burstEffects = [];
    }

    function update(dt, playerState, activeShadow, shadowSystem) {
      let newlyActivated = 0;

      for (const target of targets) {
        if (target.pulse > 0) {
          target.pulse = Math.max(0, target.pulse - dt * 2.2);
        }

        // Player touching an inactive target gives a subtle hint glow,
        // teaching that only the Shadow clone can activate it
        if (!target.active && playerState) {
          const pdx = playerState.x - target.x;
          const pdy = playerState.y - target.y;
          const pDist = Math.hypot(pdx, pdy);
          const near = pDist <= target.radius + playerState.radius + 14;
          target.playerHint = near
            ? Math.min(1, target.playerHint + dt * 5)
            : Math.max(0, target.playerHint - dt * 3);
        } else {
          target.playerHint = Math.max(0, target.playerHint - dt * 3);
        }

        // Shadow collision activates dormant target
        if (!target.active && activeShadow) {
          const dx = activeShadow.x - target.x;
          const dy = activeShadow.y - target.y;
          const hitDistance = target.radius + (activeShadow.hitRadius || activeShadow.radius);
          if (dx * dx + dy * dy <= hitDistance * hitDistance) {
            target.active = true;
            target.pulse = 1;
            newlyActivated += 1;

            burstEffects.push({
              x: target.x,
              y: target.y,
              radius: target.radius,
              maxRadius: target.radius + 64,
              life: 0.5,
              maxLife: 0.5,
            });

            if (shadowSystem && shadowSystem.spawnBurst) {
              shadowSystem.spawnBurst(target.x, target.y, 20, 50, 175, "#f0abfc", 0.55);
            }
          }
        }
      }

      for (let i = burstEffects.length - 1; i >= 0; i -= 1) {
        const b = burstEffects[i];
        b.life -= dt;
        const progress = 1 - Math.max(0, b.life / b.maxLife);
        b.radius = 18 + (b.maxRadius - 18) * progress;
        if (b.life <= 0) {
          burstEffects.splice(i, 1);
        }
      }

      return newlyActivated;
    }

    function render(ctx, time) {
      for (const target of targets) {
        ctx.save();
        ctx.translate(target.x, target.y);

        if (target.active) {
          // Glowing activated arcane sigil
          const glowRadius = 52 + Math.sin(time * 5 + target.x) * 5 + target.pulse * 20;
          const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, glowRadius);
          grad.addColorStop(0, "rgba(240, 171, 252, 0.55)");
          grad.addColorStop(0.5, "rgba(168, 85, 247, 0.28)");
          grad.addColorStop(1, "rgba(88, 28, 135, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, glowRadius, 0, Math.PI * 2);
          ctx.fill();

          // Outer spinning ring
          ctx.save();
          ctx.rotate(time * 1.4);
          ctx.strokeStyle = "#f0abfc";
          ctx.lineWidth = 2.4;
          ctx.shadowColor = "#e879f9";
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(0, 0, target.radius, 0, Math.PI * 2);
          ctx.stroke();

          // Diamond crystal rune
          ctx.fillStyle = "#e879f9";
          ctx.beginPath();
          ctx.moveTo(0, -12);
          ctx.lineTo(12, 0);
          ctx.lineTo(0, 12);
          ctx.lineTo(-12, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          // Inner bright core
          ctx.fillStyle = "#fdf4ff";
          ctx.beginPath();
          ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Dormant dark-violet target ring
          const hint = target.playerHint;
          const breathe = 0.8 + Math.sin(time * 2.6 + target.y * 0.02) * 0.2;

          // Subtle ground glow
          const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 38);
          grad.addColorStop(0, `rgba(147, 51, 234, ${0.14 * breathe + hint * 0.18})`);
          grad.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, 38, 0, Math.PI * 2);
          ctx.fill();

          // Outer dashed ring
          ctx.save();
          ctx.rotate(-time * 0.55);
          ctx.strokeStyle = `rgba(192, 132, 252, ${0.42 * breathe + hint * 0.4})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 6]);
          ctx.beginPath();
          ctx.arc(0, 0, target.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          // Hollow diamond core
          ctx.strokeStyle = `rgba(216, 180, 254, ${0.48 + hint * 0.4})`;
          ctx.fillStyle = `rgba(58, 49, 82, ${0.6 + hint * 0.2})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(0, -10);
          ctx.lineTo(10, 0);
          ctx.lineTo(0, 10);
          ctx.lineTo(-10, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Small hint label when the player stands right over a dormant target
          if (hint > 0.2) {
            ctx.fillStyle = `rgba(240, 171, 252, ${hint * 0.9})`;
            ctx.font = '600 11px "Segoe UI", sans-serif';
            ctx.textAlign = "center";
            ctx.fillText("SHADOW [J]", 0, -target.radius - 10);
          }
        }

        ctx.restore();
      }

      // Activation shockwave rings
      for (const b of burstEffects) {
        const alpha = Math.max(0, b.life / b.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = "#f0abfc";
        ctx.lineWidth = 3 * alpha + 1;
        ctx.shadowColor = "#e879f9";
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    function getStats() {
      const activated = targets.filter((t) => t.active).length;
      return {
        activated,
        total: targets.length,
        allActive: activated === targets.length,
      };
    }

    return {
      reset,
      update,
      render,
      getStats,
      getTargets: () => targets,
    };
  }

  return { create };
})();
