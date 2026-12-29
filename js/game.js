(function () {
  const Config = window.GameConfig;

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const menuOverlay = document.getElementById("menu-overlay");
  const playButton = document.getElementById("play-button");
  const hud = document.getElementById("hud");
  const menuReturnButton = document.getElementById("menu-return-button");
  const resetButton = document.getElementById("reset-button");
  const shadowEnergyFill = document.getElementById("shadow-energy-fill");
  const shadowStatus = document.getElementById("shadow-status");
  const shadowCostMark = document.getElementById("shadow-cost-mark");
  const targetsCounter = document.getElementById("targets-counter");
  const hudTargets = document.getElementById("hud-targets");

  const GameState = {
    MENU: "MENU",
    PLAYING: "PLAYING",
  };

  let state = GameState.MENU;
  let lastTimestamp = 0;
  let elapsedTime = 0;
  let viewportWidth = window.innerWidth;
  let viewportHeight = window.innerHeight;
  let renderScale = 1;
  let offsetX = 0;
  let offsetY = 0;

  // Game subsystems
  const arena = window.Arena ? window.Arena.create() : null;
  const player = window.Player ? window.Player.create() : null;
  const input = window.Input ? window.Input.create() : null;
  const shadow = window.ShadowSystem ? window.ShadowSystem.create() : null;
  const targets = window.TargetSystem ? window.TargetSystem.create() : null;

  if (shadowCostMark && Config.SHADOW) {
    const costPct = (Config.SHADOW.energyCost / Config.SHADOW.maxEnergy) * 100;
    shadowCostMark.style.left = costPct + "%";
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewportWidth = window.innerWidth;
    viewportHeight = window.innerHeight;

    canvas.width = Math.max(1, Math.floor(viewportWidth * dpr));
    canvas.height = Math.max(1, Math.floor(viewportHeight * dpr));
    canvas.style.width = viewportWidth + "px";
    canvas.style.height = viewportHeight + "px";

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Uniform scale preserving the 16:9 single-screen arena inside any viewport
    const scaleX = viewportWidth / Config.WORLD_WIDTH;
    const scaleY = viewportHeight / Config.WORLD_HEIGHT;
    renderScale = Math.min(scaleX, scaleY);

    offsetX = (viewportWidth - Config.WORLD_WIDTH * renderScale) * 0.5;
    offsetY = (viewportHeight - Config.WORLD_HEIGHT * renderScale) * 0.5;
  }

  function resetSession() {
    if (player) {
      player.reset();
    }
    if (shadow) {
      shadow.reset();
    }
    if (targets) {
      targets.reset();
    }
    if (input) {
      input.clear();
    }
    updateHud();
  }

  function updateHud() {
    if (shadow && shadowEnergyFill && shadowStatus) {
      const hs = shadow.getHudState();
      const pct = Math.max(0, Math.min(100, (hs.energy / hs.maxEnergy) * 100));
      shadowEnergyFill.style.width = pct.toFixed(1) + "%";

      shadowStatus.classList.remove("cooldown", "active");
      if (hs.active) {
        shadowStatus.textContent = "Replaying";
        shadowStatus.classList.add("active");
      } else if (hs.cooldown > 0) {
        shadowStatus.textContent = hs.cooldown.toFixed(1) + "s";
        shadowStatus.classList.add("cooldown");
      } else if (hs.energy < hs.energyCost) {
        shadowStatus.textContent = "Charging";
        shadowStatus.classList.add("cooldown");
      } else {
        shadowStatus.textContent = "Ready";
      }
    }

    if (targets && targetsCounter && hudTargets) {
      const stats = targets.getStats();
      targetsCounter.textContent = stats.activated + " / " + stats.total;
      if (stats.allActive) {
        hudTargets.classList.add("complete");
      } else {
        hudTargets.classList.remove("complete");
      }
    }
  }

  function setState(nextState) {
    state = nextState;

    if (state === GameState.PLAYING) {
      menuOverlay.classList.add("hidden");
      hud.classList.remove("hidden");
      resetSession();
      canvas.focus();
    } else {
      menuOverlay.classList.remove("hidden");
      hud.classList.add("hidden");
      if (input) {
        input.clear();
      }
    }
  }

  function update(dt) {
    elapsedTime += dt;

    if (arena && arena.update) {
      arena.update(dt, elapsedTime);
    }

    if (state === GameState.PLAYING && player && input) {
      const move = input.getMovementVector();
      player.update(dt, move, arena);

      if (shadow) {
        shadow.update(dt, player.state);
        if (input.consumeShadowAttack && input.consumeShadowAttack()) {
          shadow.activate();
        }
      }

      if (targets) {
        const activeShadow = shadow ? shadow.getActiveShadow() : null;
        targets.update(dt, player.state, activeShadow, shadow);
      }

      updateHud();
    }
  }

  function renderFallbackBackground() {
    ctx.fillStyle = Config.COLORS.floorBase;
    ctx.fillRect(0, 0, Config.WORLD_WIDTH, Config.WORLD_HEIGHT);
  }

  function render() {
    // Letterbox void fill
    ctx.fillStyle = Config.COLORS.void;
    ctx.fillRect(0, 0, viewportWidth, viewportHeight);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(renderScale, renderScale);

    // Clip to logical arena bounds
    ctx.beginPath();
    ctx.rect(0, 0, Config.WORLD_WIDTH, Config.WORLD_HEIGHT);
    ctx.clip();

    if (arena && arena.renderFloor) {
      arena.renderFloor(ctx, elapsedTime);
    } else {
      renderFallbackBackground();
    }

    if (targets && targets.render) {
      targets.render(ctx, elapsedTime);
    }

    if (shadow && shadow.renderPathPreview) {
      shadow.renderPathPreview(ctx, elapsedTime);
    }

    if (player && player.render) {
      player.render(ctx, elapsedTime);
    }

    if (shadow && shadow.renderActiveShadow) {
      shadow.renderActiveShadow(ctx, elapsedTime);
    }

    if (shadow && shadow.renderEffects) {
      shadow.renderEffects(ctx);
    }

    if (arena && arena.renderForeground) {
      arena.renderForeground(ctx, elapsedTime);
    }

    ctx.restore();
  }

  function gameLoop(timestamp) {
    if (!lastTimestamp) {
      lastTimestamp = timestamp;
    }

    const rawDt = (timestamp - lastTimestamp) / 1000;
    lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), Config.MAX_DT);

    update(dt);
    render();

    window.requestAnimationFrame(gameLoop);
  }

  function bindEvents() {
    window.addEventListener("resize", resizeCanvas);

    playButton.addEventListener("click", () => {
      setState(GameState.PLAYING);
    });

    menuReturnButton.addEventListener("click", () => {
      setState(GameState.MENU);
    });

    if (resetButton) {
      resetButton.addEventListener("click", () => {
        if (state === GameState.PLAYING) {
          resetSession();
          canvas.focus();
        }
      });
    }

    window.addEventListener("keydown", (event) => {
      if (event.code === "Escape") {
        if (state === GameState.PLAYING) {
          setState(GameState.MENU);
        }
      } else if (event.code === "KeyR" && state === GameState.PLAYING && !event.repeat) {
        resetSession();
      } else if (event.code === "Enter" && state === GameState.MENU) {
        if (document.activeElement !== playButton) {
          setState(GameState.PLAYING);
        }
      }
    });
  }

  function init() {
    resizeCanvas();
    bindEvents();
    setState(GameState.MENU);
    window.requestAnimationFrame(gameLoop);
  }

  init();
})();
