(function () {
  const Config = window.GameConfig;
  const Levels = window.Levels;

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const menuOverlay = document.getElementById("menu-overlay");
  const pauseOverlay = document.getElementById("pause-overlay");
  const completeOverlay = document.getElementById("complete-overlay");
  const victoryOverlay = document.getElementById("victory-overlay");
  const gameoverOverlay = document.getElementById("gameover-overlay");

  const playButton = document.getElementById("play-button");
  const levelPill1 = document.getElementById("select-level-1");
  const levelPill2 = document.getElementById("select-level-2");

  const pauseSubtitle = document.getElementById("pause-subtitle");
  const resumeButton = document.getElementById("resume-button");
  const pauseRestartButton = document.getElementById("pause-restart-button");
  const pauseMenuButton = document.getElementById("pause-menu-button");

  const completeTitle = document.getElementById("complete-title");
  const completeSubtitle = document.getElementById("complete-subtitle");
  const completeScore = document.getElementById("complete-score");
  const completeTime = document.getElementById("complete-time");
  const completeCasts = document.getElementById("complete-casts");
  const nextLevelButton = document.getElementById("next-level-button");
  const completeReplayButton = document.getElementById("complete-replay-button");
  const completeMenuButton = document.getElementById("complete-menu-button");

  const victoryRank = document.getElementById("victory-rank");
  const victoryScore = document.getElementById("victory-score");
  const victoryTime = document.getElementById("victory-time");
  const victoryCasts = document.getElementById("victory-casts");
  const victoryPlayAgainButton = document.getElementById("victory-play-again-button");
  const victoryMenuButton = document.getElementById("victory-menu-button");

  const gameoverEyebrow = document.getElementById("gameover-eyebrow");
  const gameoverReason = document.getElementById("gameover-reason");
  const gameoverScore = document.getElementById("gameover-score");
  const gameoverProgress = document.getElementById("gameover-progress");
  const retryLevelButton = document.getElementById("retry-level-button");
  const gameoverMenuButton = document.getElementById("gameover-menu-button");

  const hud = document.getElementById("hud");
  const hudLevelLabel = document.getElementById("hud-level-label");
  const pauseButton = document.getElementById("pause-button");
  const menuReturnButton = document.getElementById("menu-return-button");
  const resetButton = document.getElementById("reset-button");
  const shadowEnergyFill = document.getElementById("shadow-energy-fill");
  const shadowStatus = document.getElementById("shadow-status");
  const shadowCostMark = document.getElementById("shadow-cost-mark");
  const hudCasts = document.getElementById("hud-casts");
  const castsCounter = document.getElementById("casts-counter");
  const hudTimer = document.getElementById("hud-timer");
  const timerValue = document.getElementById("timer-value");
  const hudScore = document.getElementById("hud-score");
  const scoreValue = document.getElementById("score-value");
  const hudSwitches = document.getElementById("hud-switches");
  const switchesCounter = document.getElementById("switches-counter");
  const targetsCounter = document.getElementById("targets-counter");
  const hudTargets = document.getElementById("hud-targets");
  const objectiveFill = document.getElementById("objective-fill");

  const GameState = {
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    LEVEL_COMPLETE: "LEVEL_COMPLETE",
    VICTORY: "VICTORY",
    GAME_OVER: "GAME_OVER",
  };

  let state = GameState.MENU;
  let currentLevelIndex = 0;
  let timeRemaining = 90;
  let totalScore = 0;
  let levelStartScore = 0;
  let scoreBumpTimer = 0;
  let gameOverCause = "";
  let floatingTexts = [];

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

  function formatTime(seconds) {
    const clamped = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
  }

  function getCurrentLevel() {
    return Levels ? Levels.getByIndex(currentLevelIndex) : null;
  }

  function updateLevelPills() {
    if (levelPill1) levelPill1.classList.toggle("active", currentLevelIndex === 0);
    if (levelPill2) levelPill2.classList.toggle("active", currentLevelIndex === 1);
  }

  function addScore(amount) {
    if (!amount) return;
    totalScore += amount;
    scoreBumpTimer = 0.22;
    if (hudScore) hudScore.classList.add("bump");
  }

  function spawnFloatingText(x, y, text, color) {
    floatingTexts.push({
      x,
      y,
      text,
      color: color || "#f2cf83",
      life: 1.1,
      maxLife: 1.1,
    });
  }

  function updateFloatingTexts(dt) {
    for (let i = floatingTexts.length - 1; i >= 0; i -= 1) {
      const ft = floatingTexts[i];
      ft.y -= 36 * dt;
      ft.life -= dt;
      if (ft.life <= 0) {
        floatingTexts.splice(i, 1);
      }
    }
  }

  function renderFloatingTexts(ctx) {
    for (const ft of floatingTexts) {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#09070f";
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.shadowColor = ft.color;
      ctx.shadowBlur = 10;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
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

  function loadLevel(index, preserveScore) {
    currentLevelIndex = index;
    const level = getCurrentLevel();
    timeRemaining = level && level.timeLimit ? level.timeLimit : 90;
    floatingTexts = [];

    if (!preserveScore) {
      totalScore = levelStartScore;
    } else {
      levelStartScore = totalScore;
    }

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
      hudLevelLabel.textContent = "Lv." + level.id + " \u2022 " + level.name;
    }

    if (shadowCostMark && level && level.shadow) {
      const costPct = (level.shadow.energyCost / level.shadow.maxEnergy) * 100;
      shadowCostMark.style.left = costPct + "%";
    }

    updateLevelPills();
    updateHud();
  }

  function getProgressPercent() {
    if (!targets) return 0;
    const stats = targets.getStats();
    const total = stats.total + stats.switchesTotal;
    if (total <= 0) return 0;
    return Math.round(((stats.activated + stats.switchesActive) / total) * 100);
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

    if (timerValue && hudTimer) {
      timerValue.textContent = formatTime(timeRemaining);
      hudTimer.classList.toggle("urgent", timeRemaining <= 15 && state === GameState.PLAYING);
    }

    if (scoreValue) {
      scoreValue.textContent = String(totalScore);
    }

    if (targets) {
      const stats = targets.getStats();
      if (targetsCounter && hudTargets) {
        targetsCounter.textContent = stats.activated + "/" + stats.total;
        hudTargets.classList.toggle("complete", stats.allTargetsActive);
      }

      if (hudSwitches && switchesCounter) {
        if (stats.switchesTotal > 0) {
          hudSwitches.classList.remove("hidden");
          switchesCounter.textContent = stats.switchesActive + "/" + stats.switchesTotal;
          hudSwitches.classList.toggle("complete", stats.allSwitchesActive);
        } else {
          hudSwitches.classList.add("hidden");
        }
      }

      if (objectiveFill) {
        objectiveFill.style.width = getProgressPercent() + "%";
      }
    }
  }

  function showOverlay(overlay) {
    menuOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    completeOverlay.classList.add("hidden");
    victoryOverlay.classList.add("hidden");
    gameoverOverlay.classList.add("hidden");
    if (overlay) {
      overlay.classList.remove("hidden");
    }
  }

  function computeRank(score) {
    if (score >= 2800) return "Shadow Master";
    if (score >= 2000) return "Obsidian Adept";
    return "Shadow Initiate";
  }

  function setState(nextState) {
    state = nextState;

    if (state === GameState.PLAYING) {
      showOverlay(null);
      hud.classList.remove("hidden");
      canvas.focus();
    } else if (state === GameState.PAUSED) {
      const level = getCurrentLevel();
      if (pauseSubtitle && level) {
        pauseSubtitle.textContent = "Level " + level.id + ": " + level.name + " \u2022 " + formatTime(timeRemaining) + " remaining";
      }
      showOverlay(pauseOverlay);
      hud.classList.remove("hidden");
      if (input) input.clear();
    } else if (state === GameState.LEVEL_COMPLETE) {
      const level = getCurrentLevel();
      const hs = shadow ? shadow.getHudState() : { castsUsed: 0 };

      if (completeTitle) {
        completeTitle.textContent = "Level " + (level ? level.id : 1) + " Complete";
      }
      if (completeSubtitle) {
        completeSubtitle.textContent = "Time bonus awarded! Ready for the Obsidian Vault challenge?";
      }
      if (completeScore) completeScore.textContent = String(totalScore);
      if (completeTime) completeTime.textContent = formatTime(timeRemaining);
      if (completeCasts) completeCasts.textContent = String(hs.castsUsed);

      showOverlay(completeOverlay);
      hud.classList.remove("hidden");
      if (input) input.clear();
    } else if (state === GameState.VICTORY) {
      const hs = shadow ? shadow.getHudState() : { castsRemaining: 0 };

      if (victoryRank) victoryRank.textContent = computeRank(totalScore);
      if (victoryScore) victoryScore.textContent = String(totalScore);
      if (victoryTime) victoryTime.textContent = formatTime(timeRemaining);
      if (victoryCasts) {
        victoryCasts.textContent = hs.castsRemaining === null ? "\u221E" : String(hs.castsRemaining);
      }

      showOverlay(victoryOverlay);
      hud.classList.remove("hidden");
      if (input) input.clear();
    } else if (state === GameState.GAME_OVER) {
      if (gameoverEyebrow) {
        gameoverEyebrow.textContent = gameOverCause === "time" ? "Time Expired" : "Shadow Exhausted";
      }
      if (gameoverReason) {
        gameoverReason.textContent =
          gameOverCause === "time"
            ? "The countdown reached zero before all objectives were activated."
            : "You ran out of Shadow casts before clearing the Obsidian Vault. Try chaining switches and sigils!";
      }
      if (gameoverScore) gameoverScore.textContent = String(totalScore);
      if (gameoverProgress) gameoverProgress.textContent = getProgressPercent() + "%";

      showOverlay(gameoverOverlay);
      hud.classList.remove("hidden");
      if (input) input.clear();
    } else {
      showOverlay(menuOverlay);
      hud.classList.add("hidden");
      if (input) input.clear();
    }
  }

  function startNewRun(index) {
    levelStartScore = 0;
    totalScore = 0;
    loadLevel(index, true);
    setState(GameState.PLAYING);
  }

  function restartCurrentLevel() {
    loadLevel(currentLevelIndex, false);
    setState(GameState.PLAYING);
  }

  function advanceToNextLevel() {
    loadLevel(currentLevelIndex + 1, true);
    setState(GameState.PLAYING);
  }

  function handleLevelCleared() {
    const hs = shadow ? shadow.getHudState() : { castsRemaining: 0 };
    const timeBonus = Math.floor(Math.max(0, timeRemaining) * 15);
    const castBonus = hs.castsRemaining !== null ? hs.castsRemaining * 200 : 0;
    addScore(timeBonus + castBonus);
    updateHud();

    const isFinal = Levels && currentLevelIndex >= Levels.count - 1;
    setState(isFinal ? GameState.VICTORY : GameState.LEVEL_COMPLETE);
  }

  function update(dt) {
    elapsedTime += dt;

    if (scoreBumpTimer > 0) {
      scoreBumpTimer -= dt;
      if (scoreBumpTimer <= 0 && hudScore) {
        hudScore.classList.remove("bump");
      }
    }

    if (arena && arena.update && state !== GameState.PAUSED) {
      arena.update(dt, elapsedTime);
    }

    if (state === GameState.PLAYING && player && input) {
      timeRemaining = Math.max(0, timeRemaining - dt);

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
        const events = targets.update(dt, player.state, activeShadow, shadow);
        if (events && events.points && events.points.length) {
          for (const ev of events.points) {
            addScore(ev.amount);
            spawnFloatingText(ev.x, ev.y, ev.label, ev.color);
          }
        }

        const stats = targets.getStats();
        if (stats.allComplete) {
          handleLevelCleared();
        } else if (timeRemaining <= 0) {
          gameOverCause = "time";
          setState(GameState.GAME_OVER);
        } else if (shadow && shadow.isExhausted()) {
          gameOverCause = "casts";
          setState(GameState.GAME_OVER);
        }
      }

      updateFloatingTexts(dt);
      updateHud();
    } else if (state !== GameState.PAUSED) {
      if (shadow && shadow.update) {
        shadow.update(dt, null);
      }
      updateFloatingTexts(dt);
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

    renderFloatingTexts(ctx);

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
        loadLevel(0, false);
      });
    }

    if (levelPill2) {
      levelPill2.addEventListener("click", () => {
        loadLevel(1, false);
      });
    }

    playButton.addEventListener("click", () => {
      startNewRun(currentLevelIndex);
    });

    if (pauseButton) {
      pauseButton.addEventListener("click", () => {
        if (state === GameState.PLAYING) {
          setState(GameState.PAUSED);
        } else if (state === GameState.PAUSED) {
          setState(GameState.PLAYING);
        }
      });
    }

    if (resumeButton) {
      resumeButton.addEventListener("click", () => {
        if (state === GameState.PAUSED) {
          setState(GameState.PLAYING);
        }
      });
    }

    if (pauseRestartButton) {
      pauseRestartButton.addEventListener("click", restartCurrentLevel);
    }

    if (pauseMenuButton) {
      pauseMenuButton.addEventListener("click", () => setState(GameState.MENU));
    }

    if (resetButton) {
      resetButton.addEventListener("click", () => {
        if (
          state === GameState.PLAYING ||
          state === GameState.PAUSED ||
          state === GameState.GAME_OVER
        ) {
          restartCurrentLevel();
        }
      });
    }

    menuReturnButton.addEventListener("click", () => setState(GameState.MENU));

    if (nextLevelButton) {
      nextLevelButton.addEventListener("click", advanceToNextLevel);
    }

    if (completeReplayButton) {
      completeReplayButton.addEventListener("click", restartCurrentLevel);
    }

    if (completeMenuButton) {
      completeMenuButton.addEventListener("click", () => setState(GameState.MENU));
    }

    if (victoryPlayAgainButton) {
      victoryPlayAgainButton.addEventListener("click", () => startNewRun(0));
    }

    if (victoryMenuButton) {
      victoryMenuButton.addEventListener("click", () => setState(GameState.MENU));
    }

    if (retryLevelButton) {
      retryLevelButton.addEventListener("click", restartCurrentLevel);
    }

    if (gameoverMenuButton) {
      gameoverMenuButton.addEventListener("click", () => setState(GameState.MENU));
    }

    window.addEventListener("keydown", (event) => {
      if (event.code === "KeyP" && !event.repeat) {
        if (state === GameState.PLAYING) {
          setState(GameState.PAUSED);
        } else if (state === GameState.PAUSED) {
          setState(GameState.PLAYING);
        }
      } else if (event.code === "Escape") {
        if (state === GameState.PLAYING) {
          setState(GameState.PAUSED);
        } else if (state === GameState.PAUSED) {
          setState(GameState.PLAYING);
        } else if (
          state === GameState.LEVEL_COMPLETE ||
          state === GameState.VICTORY ||
          state === GameState.GAME_OVER
        ) {
          setState(GameState.MENU);
        }
      } else if (event.code === "KeyR" && !event.repeat) {
        if (
          state === GameState.PLAYING ||
          state === GameState.PAUSED ||
          state === GameState.GAME_OVER
        ) {
          restartCurrentLevel();
        }
      } else if (event.code === "Enter") {
        if (state === GameState.MENU && document.activeElement !== playButton) {
          startNewRun(currentLevelIndex);
        } else if (state === GameState.PAUSED) {
          setState(GameState.PLAYING);
        } else if (state === GameState.LEVEL_COMPLETE) {
          advanceToNextLevel();
        } else if (state === GameState.VICTORY) {
          startNewRun(0);
        } else if (state === GameState.GAME_OVER) {
          restartCurrentLevel();
        }
      }
    });
  }

  function init() {
    resizeCanvas();
    loadLevel(0, true);
    bindEvents();
    setState(GameState.MENU);
    window.requestAnimationFrame(gameLoop);
  }

  init();
})();
