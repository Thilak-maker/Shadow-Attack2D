window.Player = (function () {
  const Config = window.GameConfig;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function resolveCircleRect(entity, rect) {
    const closestX = clamp(entity.x, rect.x, rect.x + rect.w);
    const closestY = clamp(entity.y, rect.y, rect.y + rect.h);

    const dx = entity.x - closestX;
    const dy = entity.y - closestY;
    const distSq = dx * dx + dy * dy;
    const r = entity.radius;

    if (distSq >= r * r) {
      return;
    }

    if (distSq > 0.0001) {
      const dist = Math.sqrt(distSq);
      const overlap = r - dist;
      entity.x += (dx / dist) * overlap;
      entity.y += (dy / dist) * overlap;
    } else {
      // Fallback if center ever ends up exactly inside the rectangle
      const leftPen = Math.abs(entity.x - rect.x);
      const rightPen = Math.abs(rect.x + rect.w - entity.x);
      const topPen = Math.abs(entity.y - rect.y);
      const bottomPen = Math.abs(rect.y + rect.h - entity.y);
      const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

      if (minPen === leftPen) entity.x = rect.x - r;
      else if (minPen === rightPen) entity.x = rect.x + rect.w + r;
      else if (minPen === topPen) entity.y = rect.y - r;
      else entity.y = rect.y + rect.h + r;
    }
  }

  function create() {
    const state = {
      x: Config.WORLD_WIDTH * 0.5,
      y: Config.WORLD_HEIGHT * 0.5,
      vx: 0,
      vy: 0,
      radius: Config.PLAYER.radius,
      facingAngle: Math.PI * 0.5,
      walkCycle: 0,
      speedRatio: 0,
      trail: [],
    };

    function reset(spawn) {
      state.x = spawn ? spawn.x : Config.WORLD_WIDTH * 0.5;
      state.y = spawn ? spawn.y : Config.WORLD_HEIGHT * 0.5;
      state.vx = 0;
      state.vy = 0;
      state.facingAngle = -Math.PI * 0.5;
      state.walkCycle = 0;
      state.speedRatio = 0;
      state.trail = [];
    }

    function applyMovement(dt, move) {
      const { maxSpeed, acceleration, friction } = Config.PLAYER;

      if (move.x !== 0 || move.y !== 0) {
        state.vx += move.x * acceleration * dt;
        state.vy += move.y * acceleration * dt;
      } else {
        const speed = Math.hypot(state.vx, state.vy);
        if (speed > 0) {
          const drop = friction * dt;
          const newSpeed = Math.max(0, speed - drop);
          const scale = newSpeed / speed;
          state.vx *= scale;
          state.vy *= scale;
        }
      }

      const speed = Math.hypot(state.vx, state.vy);
      if (speed > maxSpeed) {
        const scale = maxSpeed / speed;
        state.vx *= scale;
        state.vy *= scale;
      }

      state.speedRatio = Math.min(1, Math.hypot(state.vx, state.vy) / maxSpeed);

      state.x += state.vx * dt;
      state.y += state.vy * dt;

      if (speed > 8) {
        const targetAngle = Math.atan2(state.vy, state.vx);
        let delta = targetAngle - state.facingAngle;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        state.facingAngle += delta * Math.min(1, dt * 14);
        state.walkCycle += dt * (8 + state.speedRatio * 6);
      }
    }

    function applyCollisions(arena, extraColliders) {
      if (!arena) return;

      const { bounds, pillars } = arena;
      const prevX = state.x;
      const prevY = state.y;

      // Arena perimeter wall boundaries
      state.x = clamp(state.x, bounds.left + state.radius, bounds.right - state.radius);
      state.y = clamp(state.y, bounds.top + state.radius, bounds.bottom - state.radius);

      // Damp velocity along the wall we collided with for crisp feel
      if (state.x !== prevX) state.vx = 0;
      if (state.y !== prevY) state.vy = 0;

      // Solid stone pillars
      if (pillars) {
        for (const pillar of pillars) {
          resolveCircleRect(state, pillar);
        }
      }

      // Locked environmental gates or barriers
      if (extraColliders) {
        for (const rect of extraColliders) {
          resolveCircleRect(state, rect);
        }
      }
    }

    function updateTrail(dt) {
      if (state.speedRatio > 0.12) {
        state.trail.push({
          x: state.x,
          y: state.y,
          life: 0.22,
          maxLife: 0.22,
          angle: state.facingAngle,
        });
        if (state.trail.length > 10) {
          state.trail.shift();
        }
      }

      for (let i = state.trail.length - 1; i >= 0; i -= 1) {
        state.trail[i].life -= dt;
        if (state.trail[i].life <= 0) {
          state.trail.splice(i, 1);
        }
      }
    }

    function update(dt, move, arena, extraColliders) {
      applyMovement(dt, move);
      applyCollisions(arena, extraColliders);
      updateTrail(dt);
    }

    function render(ctx, time) {
      const bob = Math.sin(state.walkCycle) * 2.2 * state.speedRatio;
      const breathe = Math.sin(time * 3.2) * 0.8 * (1 - state.speedRatio);

      // Subtle shadow afterimage trail while moving
      for (const ghost of state.trail) {
        const t = ghost.life / ghost.maxLife;
        ctx.fillStyle = `rgba(124, 48, 80, ${0.22 * t})`;
        ctx.beginPath();
        ctx.arc(ghost.x, ghost.y, state.radius * (0.58 + 0.35 * t), 0, Math.PI * 2);
        ctx.fill();
      }

      // Ground contact shadow
      ctx.fillStyle = Config.COLORS.shadow;
      ctx.beginPath();
      ctx.ellipse(state.x, state.y + state.radius * 0.65, state.radius * 0.95, state.radius * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(state.x, state.y + bob + breathe);
      ctx.rotate(state.facingAngle);

      // Flowing shadow cloak
      const capeFlutter = Math.sin(time * 8 + state.walkCycle) * (2.5 + 3.5 * state.speedRatio);
      ctx.fillStyle = Config.COLORS.playerCloak;
      ctx.strokeStyle = Config.COLORS.playerCloakEdge;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(4, -14);
      ctx.quadraticCurveTo(-18, -16, -24 - state.speedRatio * 6, -6 + capeFlutter * 0.6);
      ctx.quadraticCurveTo(-16, 0, -24 - state.speedRatio * 6, 7 + capeFlutter * 0.6);
      ctx.quadraticCurveTo(-18, 16, 4, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Armored shoulders / torso
      ctx.fillStyle = Config.COLORS.playerArmor;
      ctx.strokeStyle = Config.COLORS.playerTrim;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Dark hood / helm
      ctx.fillStyle = "#181423";
      ctx.strokeStyle = "#6c5d85";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(3, 0, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing amber eyes indicating facing direction
      ctx.fillStyle = Config.COLORS.playerEye;
      ctx.shadowColor = Config.COLORS.playerEye;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(9, -3.5, 1.9, 0, Math.PI * 2);
      ctx.arc(9, 3.5, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Short shadow dagger hilt peeking forward
      ctx.strokeStyle = "#9da3b8";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(10, 11);
      ctx.lineTo(22, 9);
      ctx.stroke();

      ctx.strokeStyle = Config.COLORS.playerTrim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(12, 7.5);
      ctx.lineTo(12, 14.5);
      ctx.stroke();

      ctx.restore();
    }

    return {
      state,
      reset,
      update,
      render,
    };
  }

  return { create };
})();
