(function () {
  const Config = window.GameConfig;

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const menuOverlay = document.getElementById("menu-overlay");
  const playButton = document.getElementById("play-button");
  const hud = document.getElementById("hud");
  const menuReturnButton = document.getElementById("menu-return-button");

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

  // Optional subsystems wired in later modules
  const arena = window.Arena ? window.Arena.create() : null;
  const player = window.Player ? window.Player.create() : null;
  const input = window.Input ? window.Input.create() : null;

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

  function setState(nextState) {
    state = nextState;

    if (state === GameState.PLAYING) {
      menuOverlay.classList.add("hidden");
      hud.classList.remove("hidden");
      if (player) {
        player.reset();
      }
      if (input) {
        input.clear();
      }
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

    if (player && player.render) {
      player.render(ctx, elapsedTime);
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

    window.addEventListener("keydown", (event) => {
      if (event.code === "Escape") {
        if (state === GameState.PLAYING) {
          setState(GameState.MENU);
        }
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
