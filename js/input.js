window.Input = (function () {
  const PREVENT_DEFAULT_CODES = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space",
  ]);

  function create() {
    const pressed = new Set();
    let shadowAttackQueued = false;

    function handleKeyDown(event) {
      if (PREVENT_DEFAULT_CODES.has(event.code)) {
        event.preventDefault();
      }
      if (event.code === "KeyJ" && !event.repeat) {
        shadowAttackQueued = true;
      }
      pressed.add(event.code);
    }

    function handleKeyUp(event) {
      pressed.delete(event.code);
    }

    function clear() {
      pressed.clear();
      shadowAttackQueued = false;
    }

    function consumeShadowAttack() {
      if (shadowAttackQueued) {
        shadowAttackQueued = false;
        return true;
      }
      return false;
    }

    function getMovementVector() {
      let x = 0;
      let y = 0;

      if (pressed.has("KeyA") || pressed.has("ArrowLeft")) x -= 1;
      if (pressed.has("KeyD") || pressed.has("ArrowRight")) x += 1;
      if (pressed.has("KeyW") || pressed.has("ArrowUp")) y -= 1;
      if (pressed.has("KeyS") || pressed.has("ArrowDown")) y += 1;

      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.SQRT2;
        x *= inv;
        y *= inv;
      }

      return { x, y };
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", clear);

    return {
      getMovementVector,
      consumeShadowAttack,
      clear,
    };
  }

  return { create };
})();
