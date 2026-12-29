window.Arena = (function () {
  const Config = window.GameConfig;

  function createPillars() {
    const w = Config.WORLD_WIDTH;
    const h = Config.WORLD_HEIGHT;
    const size = 66;
    const offsetX = 270;
    const offsetY = 170;

    return [
      { x: w * 0.5 - offsetX - size * 0.5, y: h * 0.5 - offsetY - size * 0.5, w: size, h: size },
      { x: w * 0.5 + offsetX - size * 0.5, y: h * 0.5 - offsetY - size * 0.5, w: size, h: size },
      { x: w * 0.5 - offsetX - size * 0.5, y: h * 0.5 + offsetY - size * 0.5, w: size, h: size },
      { x: w * 0.5 + offsetX - size * 0.5, y: h * 0.5 + offsetY - size * 0.5, w: size, h: size },
    ];
  }

  function createTorches() {
    const w = Config.WORLD_WIDTH;
    const h = Config.WORLD_HEIGHT;
    const inset = Config.WALL_THICKNESS - 2;
    return [
      { x: inset + 26, y: inset + 26, phase: 0.4 },
      { x: w - inset - 26, y: inset + 26, phase: 1.9 },
      { x: inset + 26, y: h - inset - 26, phase: 3.1 },
      { x: w - inset - 26, y: h - inset - 26, phase: 4.7 },
      { x: w * 0.5, y: inset - 10, phase: 2.3 },
      { x: w * 0.5, y: h - inset + 10, phase: 5.2 },
    ];
  }

  function createEmbers(count) {
    const list = [];
    for (let i = 0; i < count; i += 1) {
      list.push({
        x: Math.random() * Config.WORLD_WIDTH,
        y: Math.random() * Config.WORLD_HEIGHT,
        radius: 1 + Math.random() * 2.1,
        speedX: (Math.random() - 0.5) * 20,
        speedY: -12 - Math.random() * 22,
        alpha: 0.18 + Math.random() * 0.48,
        phase: Math.random() * Math.PI * 2,
      });
    }
    return list;
  }

  function createCracks() {
    // Deterministic decorative stone cracks for consistent arena look
    return [
      { x: 240, y: 180, segments: [[0, 0], [18, 12], [26, 30], [40, 34]] },
      { x: 960, y: 210, segments: [[0, 0], [-14, 16], [-32, 22], [-40, 42]] },
      { x: 310, y: 540, segments: [[0, 0], [22, -10], [34, -26], [52, -30]] },
      { x: 890, y: 520, segments: [[0, 0], [16, 14], [38, 12], [54, 24]] },
      { x: 610, y: 145, segments: [[0, 0], [10, 18], [4, 34]] },
      { x: 700, y: 575, segments: [[0, 0], [-12, -18], [-28, -24]] },
    ];
  }

  function create() {
    const bounds = {
      left: Config.WALL_THICKNESS,
      right: Config.WORLD_WIDTH - Config.WALL_THICKNESS,
      top: Config.WALL_THICKNESS,
      bottom: Config.WORLD_HEIGHT - Config.WALL_THICKNESS,
    };

    let pillars = createPillars();
    let floorHints = [];
    const torches = createTorches();
    const embers = createEmbers(34);
    const cracks = createCracks();

    function setLayout(level) {
      if (!level) {
        pillars = createPillars();
        floorHints = [];
        return;
      }
      pillars = Array.isArray(level.pillars) ? level.pillars.map((p) => ({ ...p })) : [];
      floorHints = Array.isArray(level.floorHints) ? level.floorHints : [];
    }

    function update(dt) {
      for (const e of embers) {
        e.x += e.speedX * dt;
        e.y += e.speedY * dt;

        if (e.y < -12) {
          e.y = Config.WORLD_HEIGHT + 12;
          e.x = Math.random() * Config.WORLD_WIDTH;
        }
        if (e.x < -12) {
          e.x = Config.WORLD_WIDTH + 12;
        } else if (e.x > Config.WORLD_WIDTH + 12) {
          e.x = -12;
        }
      }
    }

    function drawFloorTiles(ctx) {
      const tileSize = 64;
      const startX = bounds.left;
      const startY = bounds.top;
      const width = bounds.right - bounds.left;
      const height = bounds.bottom - bounds.top;

      ctx.fillStyle = Config.COLORS.floorBase;
      ctx.fillRect(startX, startY, width, height);

      for (let y = startY; y < bounds.bottom; y += tileSize) {
        for (let x = startX; x < bounds.right; x += tileSize) {
          const col = Math.floor((x - startX) / tileSize);
          const row = Math.floor((y - startY) / tileSize);
          const isAlt = (col + row) % 2 === 0;
          const drawW = Math.min(tileSize, bounds.right - x);
          const drawH = Math.min(tileSize, bounds.bottom - y);

          // Subtle tonal variation for carved dungeon stone
          const hash = Math.abs(Math.sin(col * 12.9898 + row * 78.233)) % 1;
          ctx.fillStyle = isAlt ? Config.COLORS.floorTileAlt : Config.COLORS.floorBase;
          ctx.fillRect(x, y, drawW, drawH);

          if (hash > 0.62) {
            ctx.fillStyle = "rgba(255, 255, 255, 0.018)";
            ctx.fillRect(x + 2, y + 2, Math.max(0, drawW - 4), Math.max(0, drawH - 4));
          } else if (hash < 0.25) {
            ctx.fillStyle = "rgba(0, 0, 0, 0.14)";
            ctx.fillRect(x + 2, y + 2, Math.max(0, drawW - 4), Math.max(0, drawH - 4));
          }

          ctx.strokeStyle = Config.COLORS.floorGrout;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 0.5, y + 0.5, drawW, drawH);
        }
      }

      // Subtle cracks
      ctx.strokeStyle = "rgba(5, 4, 9, 0.65)";
      ctx.lineWidth = 1.6;
      for (const crack of cracks) {
        ctx.beginPath();
        crack.segments.forEach(([dx, dy], idx) => {
          const px = crack.x + dx;
          const py = crack.y + dy;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }
    }

    function drawRuneCircle(ctx, time) {
      const cx = Config.WORLD_WIDTH * 0.5;
      const cy = Config.WORLD_HEIGHT * 0.5;
      const pulse = 0.78 + Math.sin(time * 1.4) * 0.22;

      ctx.save();
      ctx.translate(cx, cy);

      // Soft crimson/amber ambient glow under the sanctum seal
      const radial = ctx.createRadialGradient(0, 0, 12, 0, 0, 195);
      radial.addColorStop(0, `rgba(196, 54, 75, ${0.14 * pulse})`);
      radial.addColorStop(0.55, `rgba(212, 166, 87, ${0.06 * pulse})`);
      radial.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = radial;
      ctx.beginPath();
      ctx.arc(0, 0, 195, 0, Math.PI * 2);
      ctx.fill();

      // Concentric engraved rings
      ctx.strokeStyle = `rgba(212, 166, 87, ${0.28 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 148, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(212, 166, 87, ${0.16 * pulse})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 126, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 68, 0, Math.PI * 2);
      ctx.stroke();

      // Eight-point compass star
      ctx.save();
      ctx.rotate(time * 0.04);
      ctx.strokeStyle = `rgba(212, 166, 87, ${0.2 * pulse})`;
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 8; i += 1) {
        const angle = (Math.PI * 2 * i) / 8;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * 68, Math.sin(angle) * 68);
        ctx.lineTo(Math.cos(angle) * 148, Math.sin(angle) * 148);
        ctx.stroke();

        // Small diamond rune markers
        const mx = Math.cos(angle) * 137;
        const my = Math.sin(angle) * 137;
        ctx.fillStyle = `rgba(242, 207, 131, ${0.32 * pulse})`;
        ctx.beginPath();
        ctx.moveTo(mx, my - 4);
        ctx.lineTo(mx + 4, my);
        ctx.lineTo(mx, my + 4);
        ctx.lineTo(mx - 4, my);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      ctx.restore();
    }

    function drawWalls(ctx) {
      const w = Config.WORLD_WIDTH;
      const h = Config.WORLD_HEIGHT;
      const t = Config.WALL_THICKNESS;

      // Outer stone walls
      ctx.fillStyle = Config.COLORS.wallOuter;
      ctx.fillRect(0, 0, w, t);
      ctx.fillRect(0, h - t, w, t);
      ctx.fillRect(0, t, t, h - t * 2);
      ctx.fillRect(w - t, t, t, h - t * 2);

      // Raised bevel inner parapet
      const bevel = 12;
      ctx.fillStyle = Config.COLORS.wallTop;
      ctx.fillRect(t - bevel, t - bevel, w - (t - bevel) * 2, bevel);
      ctx.fillRect(t - bevel, h - t, w - (t - bevel) * 2, bevel);
      ctx.fillRect(t - bevel, t - bevel, bevel, h - (t - bevel) * 2);
      ctx.fillRect(w - t, t - bevel, bevel, h - (t - bevel) * 2);

      // Inner drop shadow cast by walls onto the floor
      ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
      ctx.fillRect(t, t, w - t * 2, 16);
      ctx.fillRect(t, t, 14, h - t * 2);
      ctx.fillRect(w - t - 10, t, 10, h - t * 2);
      ctx.fillRect(t, h - t - 10, w - t * 2, 10);

      // Ornate gold trim line along arena boundary
      ctx.strokeStyle = "rgba(212, 166, 87, 0.42)";
      ctx.lineWidth = 2;
      ctx.strokeRect(t + 0.5, t + 0.5, w - t * 2 - 1, h - t * 2 - 1);

      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.lineWidth = 1;
      ctx.strokeRect(t - bevel + 0.5, t - bevel + 0.5, w - (t - bevel) * 2 - 1, h - (t - bevel) * 2 - 1);
    }

    function drawPillars(ctx) {
      for (const p of pillars) {
        // Ground shadow
        ctx.fillStyle = "rgba(0, 0, 0, 0.46)";
        ctx.fillRect(p.x + 8, p.y + 10, p.w, p.h);

        // Pillar base stone
        ctx.fillStyle = "#1b1627";
        ctx.fillRect(p.x, p.y, p.w, p.h);

        // Pillar top cap
        ctx.fillStyle = "#2b243b";
        ctx.fillRect(p.x + 6, p.y + 6, p.w - 12, p.h - 12);

        // Carved bevel highlight
        ctx.strokeStyle = "rgba(212, 166, 87, 0.35)";
        ctx.lineWidth = 1.6;
        ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);

        ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
        ctx.lineWidth = 1;
        ctx.strokeRect(p.x + 8, p.y + 8, p.w - 16, p.h - 16);

        // Center crest dot
        ctx.fillStyle = "rgba(212, 166, 87, 0.35)";
        ctx.beginPath();
        ctx.moveTo(p.x + p.w * 0.5, p.y + p.h * 0.5 - 7);
        ctx.lineTo(p.x + p.w * 0.5 + 7, p.y + p.h * 0.5);
        ctx.lineTo(p.x + p.w * 0.5, p.y + p.h * 0.5 + 7);
        ctx.lineTo(p.x + p.w * 0.5 - 7, p.y + p.h * 0.5);
        ctx.closePath();
        ctx.fill();
      }
    }

    function drawTorchesAndLighting(ctx, time) {
      for (const torch of torches) {
        const flicker =
          0.86 +
          Math.sin(time * 9.5 + torch.phase) * 0.08 +
          Math.sin(time * 17.3 + torch.phase * 2.1) * 0.06;

        // Warm radial light pool
        const lightRadius = 155 * flicker;
        const grad = ctx.createRadialGradient(
          torch.x,
          torch.y,
          4,
          torch.x,
          torch.y,
          lightRadius
        );
        grad.addColorStop(0, "rgba(255, 164, 84, 0.28)");
        grad.addColorStop(0.35, "rgba(196, 84, 48, 0.10)");
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(torch.x, torch.y, lightRadius, 0, Math.PI * 2);
        ctx.fill();

        // Brazier iron bowl
        ctx.fillStyle = "#16121e";
        ctx.strokeStyle = "#8a6d3c";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(torch.x, torch.y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Flame core
        ctx.fillStyle = Config.COLORS.ember;
        ctx.beginPath();
        ctx.arc(torch.x, torch.y - 1, 5.5 * flicker, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = Config.COLORS.emberCore;
        ctx.beginPath();
        ctx.arc(torch.x, torch.y - 1.5, 2.8 * flicker, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawEmbers(ctx, time) {
      for (const e of embers) {
        const twinkle = 0.65 + Math.sin(time * 4 + e.phase) * 0.35;
        ctx.fillStyle = `rgba(255, 148, 76, ${e.alpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawVignette(ctx) {
      const cx = Config.WORLD_WIDTH * 0.5;
      const cy = Config.WORLD_HEIGHT * 0.5;
      const grad = ctx.createRadialGradient(cx, cy, 260, cx, cy, 780);
      grad.addColorStop(0, "rgba(0, 0, 0, 0)");
      grad.addColorStop(1, "rgba(4, 3, 8, 0.62)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, Config.WORLD_WIDTH, Config.WORLD_HEIGHT);
    }

    function drawFloorHints(ctx, time) {
      if (!floorHints.length) return;
      const pulse = 0.62 + Math.sin(time * 2.2) * 0.16;
      ctx.save();
      ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = `rgba(216, 180, 254, ${pulse})`;
      for (const hint of floorHints) {
        ctx.fillText(hint.text, hint.x, hint.y);
      }
      ctx.restore();
    }

    function renderFloor(ctx, time) {
      drawFloorTiles(ctx);
      drawRuneCircle(ctx, time);
      drawFloorHints(ctx, time);
      drawWalls(ctx);
    }

    function renderForeground(ctx, time) {
      drawPillars(ctx);
      drawTorchesAndLighting(ctx, time);
      drawEmbers(ctx, time);
      drawVignette(ctx);
    }

    return {
      bounds,
      get pillars() {
        return pillars;
      },
      setLayout,
      update,
      renderFloor,
      renderForeground,
    };
  }

  return { create };
})();
