window.Levels = (function () {
  const Config = window.GameConfig;
  const cx = Config.WORLD_WIDTH * 0.5;
  const cy = Config.WORLD_HEIGHT * 0.5;
  const tr = Config.TARGETS.radius;

  const LIST = [
    {
      id: 1,
      code: "level-1",
      name: "Training",
      subtitle: "Sanctum Courtyard",
      description: "Move with WASD / Arrows across a Sigil, then press J so your Shadow activates it.",
      hint: "Unlimited Shadow Energy — practice recording paths and striking all 3 Sigils.",
      timeLimit: 90,
      spawn: { x: cx, y: cy + 120 },
      shadow: {
        strictEnergy: false,
        maxEnergy: 100,
        energyCost: 15,
        energyRegen: 65,
        cooldown: 0.7,
        recordDuration: 2.8,
        lifetime: 2.6,
        maxCasts: null,
      },
      pillars: [
        { x: cx - 390, y: cy - 205, w: 62, h: 62 },
        { x: cx + 328, y: cy - 205, w: 62, h: 62 },
      ],
      switches: [],
      gate: null,
      targets: [
        { id: "train-west", x: cx - 260, y: cy - 10, radius: tr },
        { id: "train-north", x: cx, y: cy - 185, radius: tr },
        { id: "train-east", x: cx + 260, y: cy - 10, radius: tr },
      ],
      floorHints: [
        { x: cx, y: cy + 205, text: "WASD / Arrows to Move  •  Walk over a Sigil, then press J" },
      ],
    },
    {
      id: 2,
      code: "level-2",
      name: "Challenge",
      subtitle: "Obsidian Vault",
      description: "Use your Shadow to flip both Rune Switches, unlock the Vault Gate, and strike all 3 Sigils.",
      hint: "Strict Shadow limit: 5 casts total — chain nearby switches and sigils in one path!",
      timeLimit: 60,
      spawn: { x: cx, y: cy + 205 },
      shadow: {
        strictEnergy: true,
        maxEnergy: 100,
        energyCost: 48,
        energyRegen: 9,
        cooldown: 1.5,
        recordDuration: 3.2,
        lifetime: 3.0,
        maxCasts: 5,
      },
      pillars: [
        { x: cx - 285, y: cy + 25, w: 64, h: 64 },
        { x: cx + 221, y: cy + 25, w: 64, h: 64 },
        { x: cx - 285, y: cy - 175, w: 64, h: 64 },
        { x: cx + 221, y: cy - 175, w: 64, h: 64 },
      ],
      switches: [
        { id: "sw-west", x: cx - 445, y: cy + 120, size: 46, label: "A" },
        { id: "sw-east", x: cx + 445, y: cy + 120, size: 46, label: "B" },
      ],
      // Vault Gate seals the northern chamber until both switches are activated by the Shadow
      gate: {
        x: cx - 100,
        y: cy - 122,
        w: 200,
        h: 22,
        requiresSwitches: ["sw-west", "sw-east"],
      },
      targets: [
        { id: "chal-west", x: cx - 445, y: cy - 145, radius: tr },
        { id: "chal-east", x: cx + 445, y: cy - 145, radius: tr },
        { id: "chal-vault", x: cx, y: cy - 220, radius: tr + 4, lockedByGate: true },
      ],
      floorHints: [
        { x: cx, y: cy - 142, text: "ACTIVATE BOTH SWITCHES" },
      ],
    },
  ];

  function getByIndex(index) {
    return LIST[Math.max(0, Math.min(LIST.length - 1, index))];
  }

  return {
    LIST,
    count: LIST.length,
    getByIndex,
  };
})();
