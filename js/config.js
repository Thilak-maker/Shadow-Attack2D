window.GameConfig = {
  // Logical world resolution (16:9 single-screen arena)
  WORLD_WIDTH: 1280,
  WORLD_HEIGHT: 720,

  // Wall thickness around the arena perimeter
  WALL_THICKNESS: 54,

  // Max frame delta time (seconds) to avoid tunneling on tab switch
  MAX_DT: 0.05,

  // Dark fantasy palette
  COLORS: {
    void: "#07060b",
    wallOuter: "#13101c",
    wallTop: "#251f33",
    wallBevel: "#352d48",
    wallTrim: "#d4a657",
    floorBase: "#181523",
    floorTileAlt: "#1c1828",
    floorGrout: "#0e0c15",
    runePrimary: "rgba(212, 166, 87, 0.24)",
    runeGlow: "rgba(196, 54, 75, 0.22)",
    ember: "#ff8c42",
    emberCore: "#ffd68a",
    crimson: "#c4364b",
    shadow: "rgba(0, 0, 0, 0.55)",
    playerCloak: "#2b1d3d",
    playerCloakEdge: "#7c3050",
    playerArmor: "#4a435d",
    playerTrim: "#e0b363",
    playerEye: "#ff9b4d",
    shadowCore: "#b06cff",
    shadowBody: "#4c1d95",
    shadowEdge: "#d8b4fe",
    shadowGlow: "rgba(168, 85, 247, 0.55)",
    shadowTrail: "rgba(147, 51, 234, 0.35)",
    targetInactive: "#3a3152",
    targetActive: "#e879f9",
  },

  PLAYER: {
    radius: 20,
    maxSpeed: 290,
    acceleration: 2100,
    friction: 1650,
  },

  SHADOW: {
    recordDuration: 2.6,
    sampleInterval: 0.025,
    lifetime: 2.4,
    maxEnergy: 100,
    energyCost: 45,
    energyRegen: 18,
    cooldown: 1.4,
    radius: 20,
    hitRadiusBonus: 8,
  },

  TARGETS: {
    radius: 22,
  },
};
