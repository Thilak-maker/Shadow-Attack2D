(function () {
  const Config = window.GameConfig;
  const Levels = window.Levels;

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const menuOverlay = document.getElementById("menu-overlay");
  const completeOverlay = document.getElementById("complete-overlay");
  const failedOverlay = document.getElementById("failed-overlay");

  const playButton = document.getElementById("play-button");
  const levelPill1 = document.getElementById("select-level-1");
  const levelPill2 = document.getElementById("select-level-2");

  const completeEyebrow = document.getElementById("complete-eyebrow");
  const completeTitle = document.getElementById("complete-title");
  const completeSubtitle = document.getElementById("complete-subtitle");
  const completeTime = document.getElementById("complete-time");
  const completeCasts = document.getElementById("complete-casts");
  const nextLevelButton = document.getElementById("next-level-button");
  const nextLevelLabel = document.getElementById("next-level-label");
  const completeReplayButton = document.getElementById("complete-replay-button");
  const completeMenuButton = document.getElementById("complete-menu-button");

  const retryLevelButton = document.getElementById("retry-level-button");
  const failedMenuButton = document.getElementById("failed-menu-button");

  const hud = document.getElementById("hud");
  const hudLevelLabel = document.getElementById("hud-level-label");
  const menuReturnButton = document.getElementById("menu-return-button");
  const resetButton = document.getElementById("reset-button");
  const shadowEnergyFill = document.getElementById("shadow-energy-fill");
  const shadowStatus = document.getElementById("shadow-status");
  const shadowCostMark = document.getElementById("shadow-cost-mark");
  const hudCasts = document.getElementById("hud-casts");
  const castsCounter = document.getElementById("casts-counter");
  const hudSwitches = document.getElementById("hud-switches");
  const switchesCounter = document.getElementById("switches-counter");
  const targetsCounter = document.getElementById("targets-counter");
  const hudTargets = document.getElementById("hud-targets");

  const GameState = {
    MENU: "MENU",
    PLAYING: "PLAYING",
    LEVEL_COMPLETE: "LEVEL_COMPLETE",
    LEVEL_FAILED: "LEVEL_FAILED",
  };

  let state = GameState.MENU;
  let currentLevelIndex = 0;
  let levelElapsed = 0;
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

  function getCurrentLevel() {
    return Levels ? Levels.getByIndex(currentLevelIndex) : null;
  }

  function updateLevelPills() {
    if (levelPill1) levelPill1.classList.toggle("active", currentLevelIndex === 0);
    if (levelPill2) levelPill2.classList.toggle("active", currentLevelIndex === 1);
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

    const scaleX = viewportWidth / Config.WORLD_WIDTH;
    const scaleY = viewportHeight / Config.WORLD_HEIGHT;
    renderScale = Math.min(scaleX, scaleY);

    offsetX = (viewportWidth - Config.WORLD_WIDTH * renderScale) * 0.5;
    offsetY = (viewportHeight - Config.WORLD_HEIGHT * renderScale) * 0.5;
  }

  function loadLevel(index) {
    currentLevelIndex = index;
    const level = getCurrentLevel();
    levelElapsed = 0;

    if (arena && arena.setLayout) {
      arena.setLayout(level);
    }
    if (player) {
      player.reset(level ? level.spawn : null);
    }
    if (shadow) {
      shadow.configure(level ? level.shadow : null);
    }
    if (targets && targets.loadLevel) {
      targets.loadLevel(level);
    }
    if (input) {
      input.clear();
    }

    if (hudLevelLabel && level) {
      hudLevelLabel.textContent = "Level " + level.id + " \u2022 " + level.name;
    }

    if (shadowCostMark && level && level.shadow) {
      const costPct = (level.shadow.energyCost / level.shadow.maxEnergy) * 100;
      shadowCostMark.style.left = costPct + "%";
    }

    updateLevelPills();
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
      } else if (hs.exhausted) {
        shadowStatus.textContent = "Empty";
        shadowStatus.classList.add("cooldown");
      } else if (hs.cooldown > 0) {
        shadowStatus.textContent = hs.cooldown.toFixed(1) + "s";
        shadowStatus.classList.add("cooldown");
      } else if (hs.energy < hs.energyCost) {
        shadowStatus.textContent = "Charging";
        shadowStatus.classList.add("cooldown");
      } else if (!hs.strictEnergy) {
        shadowStatus.textContent = "Free";
      } else {
        shadowStatus.textContent = "Ready";
      }

      if (hudCasts && castsCounter) {
        if (hs.maxCasts !== null) {
          hudCasts.classList.remove("hidden");
          castsCounter.textContent = hs.castsRemaining + " / " + hs.maxCasts;
          hudCasts.classList.toggle("low", hs.castsRemaining <= 1);
        } else {
          hudCasts.classList.add("hidden");
        }
      }
    }

    if (targets) {
      const stats = targets.getStats();
      if (targetsCounter && hudTargets) {
        targetsCounter.textContent = stats.activated + " / " + stats.total;
        hudTargets.classList.toggle("complete", stats.allTargetsActive);
      }

      if (hudSwitches && switchesCounter) {
        if (stats.switchesTotal > 0) {
          hudSwitches.classList.remove("hidden");
          switchesCounter.textContent = stats.switchesActive + " / " + stats.switchesTotal;
          hudSwitches.classList.toggle("complete", stats.allSwitchesActive);
        } else {
          hudSwitches.classList.add("hidden");
        }
      }
    }
  }

  function showOverlay(overlay) {
    menuOverlay.classList.add("hidden");
    completeOverlay.classList.add("hidden");
    failedOverlay.classList.add("hidden");
    if (overlay) {
      overlay.classList.remove("hidden");
    }
  }

  function setState(nextState) {
    state = nextState;

    if (state === GameState.PLAYING) {
      showOverlay(null);
      hud.classList.remove("hidden");
      canvas.focus();
    } else if (state === GameState.LEVEL_COMPLETE) {
      const level = getCurrentLevel();
      const isFinal = Levels && currentLevelIndex >= Levels.count - 1;
      const hs = shadow ? shadow.getHudState() : { castsUsed: 0 };

      if (completeEyebrow) {
        completeEyebrow.textContent = isFinal ? "Victory" : "Sanctum Cleared";
      }
      if (completeTitle) {
        completeTitle.textContent = isFinal
          ? "All Levels Cleared!"
          : "Level " + (level ? level.id : 1) + " Complete";
      }
      if (completeSubtitle) {
        completeSubtitle.textContent = isFinal
          ? "You conquered the Obsidian Vault using precision shadows."
          : "Training complete! Ready for the Challenge Vault with switches and strict energy?";
      }
      if (completeTime) {
        completeTime.textContent = levelElapsed.toFixed(1) + "s";
      }
      if (completeCasts) {
        completeCasts.textContent = String(hs.castsUsed);
      }
      if (nextLevelLabel) {
        nextLevelLabel.textContent = isFinal ? "Play Again" : "Next Level";
      }

      showOverlay(completeOverlay);
      hud.classList.remove("hidden");
      if (input) input.clear();
    } else if (state === GameState.LEVEL_FAILED) {
      showOverlay(failedOverlay);
      hud.classList.remove("hidden");
      if (input) input.clear();
    } else {
      showOverlay(menuOverlay);
      hud.classList.add("hidden");
      if (input) input.clear();
    }
  }

  function startLevel(index) {
    loadLevel(index);
    setState(GameState.PLAYING);
  }

  function update(dt) {
    elapsedTime += dt;

    if (arena && arena.update) {
      arena.update(dt, elapsedTime);
    }

    if (state === GameState.PLAYING && player && input) {
      levelElapsed += dt;
      const move = input.getMovementVector();
      const blockingRects = targets && targets.getBlockingRects ? targets.getBlockingRects() : [];
      player.update(dt, move, arena, blockingRects);

      if (shadow) {
        shadow.update(dt, player.state);
        if (input.consumeShadowAttack && input.consumeShadowAttack()) {
          shadow.activate();
        }
      }

      if (targets) {
        const activeShadow = shadow ? shadow.getActiveShadow() : null;
        targets.update(dt, player.state, activeShadow, shadow);

        const stats = targets.getStats();
        if (stats.allComplete) {
          setState(GameState.LEVEL_COMPLETE);
        } else if (shadow && shadow.isExhausted()) {
          setState(GameState.LEVEL_FAILED);
        }
      }

      updateHud();
    } else if (shadow && shadow.update) {
      // Keep fading particles alive on completion/failure overlays
      shadow.update(dt, null);
    }
  }

  function renderFallbackBackground() {
    ctx.fillStyle = Config.COLORS.floorBase;
    ctx.fillRect(0, 0, Config.WORLD_WIDTH, Config.WORLD_HEIGHT);
  }

  function render() {
    ctx.fillStyle = Config.COLORS.void;
    ctx.fillRect(0, 0, viewportWidth, viewportHeight);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(renderScale, renderScale);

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

    if (levelPill1) {
      levelPill1.addEventListener("click", () => {
        currentLevelIndex = 0;
        updateLevelPills();
        loadLevel(0);
      });
    }

    if (levelPill2) {
      levelPill2.addEventListener("click", () => {
        currentLevelIndex = 1;
        updateLevelPills();
        loadLevel(1);
      });
    }

    playButton.addEventListener("click", () => {
      startLevel(currentLevelIndex);
    });

    menuReturnButton.addEventListener("click", () => {
      setState(GameState.MENU);
    });

    if (resetButton) {
      resetButton.addEventListener("click", () => {
        if (state === GameState.PLAYING || state === GameState.LEVEL_FAILED) {
          startLevel(currentLevelIndex);
        }
      });
    }

    if (nextLevelButton) {
      nextLevelButton.addEventListener("click", () => {
        const isFinal = Levels && currentLevelIndex >= Levels.count - 1;
        startLevel(isFinal ? 0 : currentLevelIndex + 1);
      });
    }

    if (completeReplayButton) {
      completeReplayButton.addEventListener("click", () => {
        startLevel(currentLevelIndex);
      });
    }

    if (completeMenuButton) {
      completeMenuButton.addEventListener("click", () => {
        setState(GameState.MENU);
      });
    }

    if (retryLevelButton) {
      retryLevelButton.addEventListener("click", () => {
        startLevel(currentLevelIndex);
      });
    }

    if (failedMenuButton) {
      failedMenuButton.addEventListener("click", () => {
        setState(GameState.MENU);
      });
    }

    window.addEventListener("keydown", (event) => {
      if (event.code === "Escape") {
        if (state === GameState.PLAYING || state === GameState.LEVEL_COMPLETE || state === GameState.LEVEL_FAILED) {
          setState(GameState.MENU);
        }
      } else if (event.code === "KeyR" && !event.repeat) {
        if (state === GameState.PLAYING || state === GameState.LEVEL_FAILED) {
          startLevel(currentLevelIndex);
        }
      } else if (event.code === "Enter") {
        if (state === GameState.MENU && document.activeElement !== playButton) {
          startLevel(currentLevelIndex);
        } else if (state === GameState.LEVEL_COMPLETE) {
          const isFinal = Levels && currentLevelIndex >= Levels.count - 1;
          startLevel(isFinal ? 0 : currentLevelIndex + 1);
        } else if (state === GameState.LEVEL_FAILED) {
          startLevel(currentLevelIndex);
        }
      }
    });
  }

  function init() {
    resizeCanvas();
    loadLevel(0);
    bindEvents();
    setState(GameState.MENU);
    window.requestAnimationFrame(gameLoop);
  }

  init();
})();
