// État d'animation de la figurine, partagé entre l'interface (React) et la
// scène 3D. La scène lit ces cibles à chaque image et s'en rapproche en douceur.

/** Costume : « 1914 » (classique) ou « 2026 » (accessoires jaunes). */
export type Era = "1914" | "2026";

export type Mood = "idle" | "happy" | "surprised" | "dance";

export type CharlotMotion = {
  mood: Mood;
  wave: number;
  tip: number;
  lean: number;
  squash: number;
  lookX: number;
  lookY: number;
};

export const createMotion = (): CharlotMotion => ({
  mood: "idle",
  wave: 0,
  tip: 0,
  lean: 0,
  squash: 0,
  lookX: 0,
  lookY: 0,
});

/** Commandes de la scène : rotation au glisser et animation de la figurine. */
export type StageControls = { spin: number; dragging: boolean; motion: CharlotMotion };

export const createStageControls = (): StageControls => ({
  spin: 0,
  dragging: false,
  motion: createMotion(),
});
