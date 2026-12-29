window.TargetSystem = (function () {
  const Config = window.GameConfig;

  function createDefaultTargets() {
    const cx = Config.WORLD_WIDTH * 0.5;
    const cy = Config.WORLD_HEIGHT * 0.5;
    const r = Config.TARGETS.radius;

    return [
      { id: "north", x: cx, y: cy - 210, radius: r, active: false, pulse: 0, playerHint: 0, lockedByGate: false },
      { id: "south", x: cx, y: cy + 210, radius: r, active: false, pulse: 0, playerHint: 0, lockedByGate: false },
      { id: "west", x: cx - 445, y: cy, radius: r, active: false, pulse: 0, playerHint: 0, lockedByGate: false },
      { id: "east", x: cx + 445, y: cy, radius: r, active: false, pulse: 0, playerHint: 0, lockedByGate: false },
    ];
  }

  function create() {
    let targets = createDefaultTargets();
    let switches = [];
    let gate = null;
    let burstEffects = [];
    let currentLevel = null;

    function loadLevel(level) {
      currentLevel = level || null;
      burstEffects = [];

      if (!level) {
        targets = createDefaultTargets();
        switches = [];
        gate = null;
        return;
      }

      targets = (level.targets || []).map((t) => ({
        id: t.id,
        x: t.x,
        y: t.y,
        radius: t.radius || Config.TARGETS.radius,
        lockedByGate: Boolean(t.lockedByGate),
        active: false,
        pulse: 0,
        playerHint: 0,
      }));

      switches = (level.switches || []).map((s) => ({
        id: s.id,
        x: s.x,
        y: s.y,
        size: s.size || 46,
        label: s.label || "",
        active: false,
        pulse: 0,
        playerHint: 0,
      }));

      gate = level.gate
        ? {
            x: level.gate.x,
            y: level.gate.y,
            w: level.gate.w,
            h: level.gate.h,
            requiresSwitches: [...(level.gate.requiresSwitches || [])],
            open: false,
            openAnim: 0,
          }
        : null;
    }

    function reset() {
      loadLevel(currentLevel);
    }

    function isSwitchActive(id) {
      const found = switches.find((s) => s.id === id);
      return Boolean(found && found.active);
    }

    function getBlockingRects() {
      if (gate && !gate.open) {
        return [{ x: gate.x, y: gate.y, w: gate.w, h: gate.h }];
      }
      return [];
    }

    function update(dt, playerState, activeShadow, shadowSystem) {
      const events = {
        targetsActivated: 0,
        switchesActivated: 0,
        gateUnlocked: false,
        points: [],
      };

      // Update environmental switches (Shadow-only activation)
      for (const sw of switches) {
        if (sw.pulse > 0) {
          sw.pulse = Math.max(0, sw.pulse - dt * 2.2);
        }
        const half = sw.size * 0.5;

        if (!sw.active && playerState) {
          const dist = Math.hypot(playerState.x - sw.x, playerState.y - sw.y);
          const near = dist <= half + playerState.radius + 14;
          sw.playerHint = near
            ? Math.min(1, sw.playerHint + dt * 5)
            : Math.max(0, sw.playerHint - dt * 3);
        } else {
          sw.playerHint = Math.max(0, sw.playerHint - dt * 3);
        }

        if (!sw.active && activeShadow) {
          const dx = activeShadow.x - sw.x;
          const dy = activeShadow.y - sw.y;
          const hitRadius = half + (activeShadow.hitRadius || activeShadow.radius) * 0.85;
          if (dx * dx + dy * dy <= hitRadius * hitRadius) {
            sw.active = true;
            sw.pulse = 1;
            events.switchesActivated += 1;
            events.points.push({ x: sw.x, y: sw.y - half - 8, amount: 200, label: "+200", color: "#f2cf83" });

            burstEffects.push({
              x: sw.x,
              y: sw.y,
              radius: half,
              maxRadius: half + 62,
              life: 0.55,
              maxLife: 0.55,
              color: "#d4a657",
            });

            if (shadowSystem && shadowSystem.spawnBurst) {
              shadowSystem.spawnBurst(sw.x, sw.y, 18, 45, 165, "#f2cf83", 0.52);
            }
          }
        }
      }

      // Check Vault Gate unlock condition
      if (gate && !gate.open) {
        const allReq = gate.requiresSwitches.every((id) => isSwitchActive(id));
        if (allReq) {
          gate.open = true;
          events.gateUnlocked = true;
          const gx = gate.x + gate.w * 0.5;
          const gy = gate.y + gate.h * 0.5;
          events.points.push({ x: gx, y: gy - 14, amount: 300, label: "GATE OPEN +300", color: "#f0abfc" });
          burstEffects.push({
            x: gx,
            y: gy,
            radius: 24,
            maxRadius: 155,
            life: 0.65,
            maxLife: 0.65,
            color: "#e879f9",
          });
          if (shadowSystem && shadowSystem.spawnBurst) {
            shadowSystem.spawnBurst(gx, gy, 28, 70, 220, "#f0abfc", 0.6);
          }
        }
      }

      if (gate && gate.open && gate.openAnim < 1) {
        gate.openAnim = Math.min(1, gate.openAnim + dt * 2.2);
      }

      // Update Sigil Targets (Shadow-only activation)
      for (const target of targets) {
        if (target.pulse > 0) {
          target.pulse = Math.max(0, target.pulse - dt * 2.2);
        }

        const locked = Boolean(target.lockedByGate && gate && !gate.open);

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

        if (!target.active && !locked && activeShadow) {
          const dx = activeShadow.x - target.x;
          const dy = activeShadow.y - target.y;
          const hitDistance = target.radius + (activeShadow.hitRadius || activeShadow.radius);
          if (dx * dx + dy * dy <= hitDistance * hitDistance) {
            target.active = true;
            target.pulse = 1;
            events.targetsActivated += 1;
            events.points.push({ x: target.x, y: target.y - target.radius - 8, amount: 250, label: "+250", color: "#e879f9" });

            burstEffects.push({
              x: target.x,
              y: target.y,
              radius: target.radius,
              maxRadius: target.radius + 64,
              life: 0.5,
              maxLife: 0.5,
              color: "#f0abfc",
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

      return events;
    }

    function renderConduits(ctx, time) {
      if (!gate || !switches.length) return;
      const gx = gate.x + gate.w * 0.5;
      const gy = gate.y + gate.h * 0.5;

      for (const sw of switches) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(sw.x, sw.y);
        ctx.lineTo(sw.x, gy);
        ctx.lineTo(gx, gy);

        if (sw.active) {
          ctx.strokeStyle = "rgba(242, 207, 131, 0.72)";
          ctx.lineWidth = 4;
          ctx.shadowColor = "#d4a657";
          ctx.shadowBlur = 12;
        } else {
          ctx.strokeStyle = "rgba(124, 92, 168, 0.25)";
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 8]);
          ctx.lineDashOffset = -time * 16;
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    function renderSwitches(ctx, time) {
      for (const sw of switches) {
        const half = sw.size * 0.5;
        ctx.save();
        ctx.translate(sw.x, sw.y);

        if (sw.active) {
          const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 48 + sw.pulse * 18);
          glow.addColorStop(0, "rgba(242, 207, 131, 0.52)");
          glow.addColorStop(0.55, "rgba(168, 85, 247, 0.22)");
          glow.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(0, 0, 48 + sw.pulse * 18, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#3f2e18";
          ctx.strokeStyle = "#f2cf83";
          ctx.lineWidth = 2.6;
          ctx.shadowColor = "#d4a657";
          ctx.shadowBlur = 14;
          ctx.fillRect(-half, -half, sw.size, sw.size);
          ctx.strokeRect(-half, -half, sw.size, sw.size);

          ctx.fillStyle = "#fff1c2";
          ctx.font = '700 16px "Georgia", serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(sw.label || "✓", 0, 1);
        } else {
          const breathe = 0.78 + Math.sin(time * 2.4 + sw.x * 0.01) * 0.22;
          ctx.fillStyle = "#221b33";
          ctx.strokeStyle = `rgba(212, 166, 87, ${0.42 * breathe + sw.playerHint * 0.45})`;
          ctx.lineWidth = 2.2;
          ctx.fillRect(-half, -half, sw.size, sw.size);
          ctx.strokeRect(-half, -half, sw.size, sw.size);

          // Corner rivets
          ctx.strokeStyle = `rgba(192, 132, 252, ${0.35 + sw.playerHint * 0.4})`;
          ctx.lineWidth = 1.4;
          ctx.strokeRect(-half + 6, -half + 6, sw.size - 12, sw.size - 12);

          ctx.fillStyle = `rgba(242, 207, 131, ${0.7 + sw.playerHint * 0.3})`;
          ctx.font = '700 15px "Georgia", serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(sw.label || "S", 0, 1);

          if (sw.playerHint > 0.2) {
            ctx.fillStyle = `rgba(242, 207, 131, ${sw.playerHint})`;
            ctx.font = '600 11px "Segoe UI", sans-serif';
            ctx.fillText("SHADOW [J]", 0, -half - 12);
          }
        }

        ctx.restore();
      }
    }

    function renderGate(ctx, time) {
      if (!gate) return;

      // Stone anchor pillars on both ends of the gate
      ctx.save();
      ctx.fillStyle = "#251f33";
      ctx.strokeStyle = "rgba(212, 166, 87, 0.5)";
      ctx.lineWidth = 1.6;
      ctx.fillRect(gate.x - 16, gate.y - 6, 16, gate.h + 12);
      ctx.strokeRect(gate.x - 16, gate.y - 6, 16, gate.h + 12);
      ctx.fillRect(gate.x + gate.w, gate.y - 6, 16, gate.h + 12);
      ctx.strokeRect(gate.x + gate.w, gate.y - 6, 16, gate.h + 12);

      if (!gate.open) {
        const pulse = 0.72 + Math.sin(time * 5.2) * 0.28;
        ctx.fillStyle = `rgba(124, 58, 237, ${0.42 * pulse})`;
        ctx.shadowColor = "#a855f7";
        ctx.shadowBlur = 18;
        ctx.fillRect(gate.x, gate.y + 3, gate.w, gate.h - 6);

        ctx.strokeStyle = `rgba(240, 171, 252, ${0.85 * pulse})`;
        ctx.lineWidth = 2.4;
        ctx.strokeRect(gate.x, gate.y + 2, gate.w, gate.h - 4);

        // Energy seal chevrons
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#fdf4ff";
        ctx.font = '700 11px "Segoe UI", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const activeCount = gate.requiresSwitches.filter((id) => isSwitchActive(id)).length;
        ctx.fillText(
          `LOCKED  ${activeCount}/${gate.requiresSwitches.length}`,
          gate.x + gate.w * 0.5,
          gate.y + gate.h * 0.5
        );
      } else if (gate.openAnim < 1) {
        ctx.globalAlpha = 1 - gate.openAnim;
        ctx.strokeStyle = "#f0abfc";
        ctx.lineWidth = 3;
        ctx.strokeRect(gate.x, gate.y + gate.openAnim * 10, gate.w, Math.max(2, gate.h - gate.openAnim * 20));
      }

      ctx.restore();
    }

    function renderTargets(ctx, time) {
      for (const target of targets) {
        const locked = Boolean(target.lockedByGate && gate && !gate.open);
        ctx.save();
        ctx.translate(target.x, target.y);

        if (target.active) {
          const glowRadius = 52 + Math.sin(time * 5 + target.x) * 5 + target.pulse * 20;
          const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, glowRadius);
          grad.addColorStop(0, "rgba(240, 171, 252, 0.55)");
          grad.addColorStop(0.5, "rgba(168, 85, 247, 0.28)");
          grad.addColorStop(1, "rgba(88, 28, 135, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, glowRadius, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          ctx.rotate(time * 1.4);
          ctx.strokeStyle = "#f0abfc";
          ctx.lineWidth = 2.4;
          ctx.shadowColor = "#e879f9";
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(0, 0, target.radius, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = "#e879f9";
          ctx.beginPath();
          ctx.moveTo(0, -12);
          ctx.lineTo(12, 0);
          ctx.lineTo(0, 12);
          ctx.lineTo(-12, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          ctx.fillStyle = "#fdf4ff";
          ctx.beginPath();
          ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const hint = target.playerHint;
          const breathe = 0.8 + Math.sin(time * 2.6 + target.y * 0.02) * 0.2;

          const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 38);
          grad.addColorStop(
            0,
            locked
              ? "rgba(88, 60, 110, 0.14)"
              : `rgba(147, 51, 234, ${0.14 * breathe + hint * 0.18})`
          );
          grad.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, 38, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          ctx.rotate(-time * (locked ? 0.2 : 0.55));
          ctx.strokeStyle = locked
            ? "rgba(148, 130, 175, 0.35)"
            : `rgba(192, 132, 252, ${0.45 * breathe + hint * 0.4})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 6]);
          ctx.beginPath();
          ctx.arc(0, 0, target.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          ctx.strokeStyle = locked
            ? "rgba(160, 145, 185, 0.4)"
            : `rgba(216, 180, 254, ${0.5 + hint * 0.4})`;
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

          if (hint > 0.2 && !locked) {
            ctx.fillStyle = `rgba(240, 171, 252, ${hint * 0.9})`;
            ctx.font = '600 11px "Segoe UI", sans-serif';
            ctx.textAlign = "center";
            ctx.fillText("SHADOW [J]", 0, -target.radius - 10);
          }
        }

        ctx.restore();
      }
    }

    function render(ctx, time) {
      renderConduits(ctx, time);
      renderSwitches(ctx, time);
      renderGate(ctx, time);
      renderTargets(ctx, time);

      for (const b of burstEffects) {
        const alpha = Math.max(0, b.life / b.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = b.color || "#f0abfc";
        ctx.lineWidth = 3 * alpha + 1;
        ctx.shadowColor = b.color || "#e879f9";
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    function getStats() {
      const activated = targets.filter((t) => t.active).length;
      const switchesActive = switches.filter((s) => s.active).length;
      const allTargetsActive = activated === targets.length;
      const allSwitchesActive = switchesActive === switches.length;

      return {
        activated,
        total: targets.length,
        switchesActive,
        switchesTotal: switches.length,
        gateOpen: gate ? gate.open : true,
        allTargetsActive,
        allSwitchesActive,
        allComplete: allTargetsActive && allSwitchesActive,
      };
    }

    return {
      loadLevel,
      reset,
      update,
      render,
      getBlockingRects,
      getStats,
      getTargets: () => targets,
      getSwitches: () => switches,
      getGate: () => gate,
    };
  }

  return { create };
})();
