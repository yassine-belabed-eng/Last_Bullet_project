// Figurine 3D de la mascotte, construite en three.js pur à partir de la
// géométrie procédurale du projet Charlot (aucun modèle, texture ou HDR
// téléchargé). Les animations reprennent celles de la version React Three
// Fiber d'origine, image par image.
import {
  BoxGeometry,
  BufferGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  TorusGeometry,
} from "three";
import type { MeshStandardMaterialParameters } from "three";
import type { CharlotMotion, Era } from "./motion";
import { palette } from "./palette";

type Vec3 = [number, number, number];

interface Placement {
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3 | number;
}

function place<T extends Object3D>(object: T, { position, rotation, scale }: Placement = {}): T {
  if (position) object.position.set(...position);
  if (rotation) object.rotation.set(...rotation);
  if (typeof scale === "number") object.scale.setScalar(scale);
  else if (scale) object.scale.set(...scale);
  return object;
}

function group(placement: Placement, ...children: Object3D[]): Group {
  const g = place(new Group(), placement);
  if (children.length) g.add(...children);
  return g;
}

const HAT_Y = 0.48;
const ARM_UP = -0.75;
const SIDES = [-1, 1] as const;

/** Parties animées de la figurine. */
export interface CharlotFigure {
  root: Group;
  /** Applique les cibles de `motion` (t : temps écoulé, dt : durée de l'image, en secondes). */
  update: (motion: CharlotMotion, t: number, dt: number, reducedMotion: boolean) => void;
}

export function buildCharlot(era: Era): CharlotFigure {
  const modern = era === "2026";
  const band = modern ? palette.yellow : palette.vest;

  // Matériaux partagés (un par couleur et finition)
  const materials = new Map<string, Material>();
  const std = (color: string, roughness = 1, extra: MeshStandardMaterialParameters = {}) => {
    const key = `${color}|${roughness}|${JSON.stringify(extra)}`;
    let material = materials.get(key);
    if (!material) {
      material = new MeshStandardMaterial({ color, roughness, ...extra });
      materials.set(key, material);
    }
    return material;
  };
  const cloth = (color: string) => std(color, 0.95);
  const mesh = (geometry: BufferGeometry, material: Material, placement?: Placement) =>
    place(new Mesh(geometry, material), placement);

  const bowlerHat = () =>
    group(
      {},
      mesh(new CylinderGeometry(0.68, 0.7, 0.05, 40), std(palette.ink, 0.3)),
      mesh(new SphereGeometry(0.44, 32, 24), std(palette.ink, 0.3), {
        position: [0, 0.2, 0],
        scale: [1, 0.95, 1],
      }),
      mesh(new CylinderGeometry(0.452, 0.458, 0.12, 40), std(band, 0.6), {
        position: [0, 0.09, 0],
      }),
    );

  const root = new Group();

  // Chaussures
  for (const side of SIDES) {
    const shoe = group(
      { position: [side * 0.25, 0.13, 0.1], rotation: [0, side * 0.35, 0] },
      mesh(new SphereGeometry(1, 24, 16), std(palette.ink, 0.2), { scale: [0.27, 0.15, 0.42] }),
    );
    if (modern) {
      shoe.add(
        mesh(new SphereGeometry(1, 24, 12), std(palette.yellow, 0.5), {
          position: [0, -0.09, 0],
          scale: [0.29, 0.05, 0.44],
        }),
      );
    }
    root.add(shoe);
  }

  // Pantalon large
  for (const side of SIDES) {
    root.add(
      group(
        { position: [side * 0.23, 0, 0] },
        mesh(new CylinderGeometry(0.23, 0.21, 0.6, 24), cloth(palette.trousers), {
          position: [0, 0.52, 0],
        }),
        mesh(new CylinderGeometry(0.235, 0.235, 0.1, 24), cloth(palette.trousers), {
          position: [0, 0.26, 0],
        }),
      ),
    );
  }

  // Veste, gilet, boutons, chemise, nœud papillon
  root.add(
    mesh(new CapsuleGeometry(0.43, 0.3, 8, 24), cloth(palette.jacket), {
      position: [0, 1.0, 0],
      scale: [1, 1, 0.85],
    }),
    mesh(new SphereGeometry(1, 24, 16), cloth(palette.vest), {
      position: [0, 0.95, 0.24],
      scale: [0.26, 0.4, 0.2],
    }),
    ...[0.8, 0.94, 1.08].map((y) =>
      mesh(new SphereGeometry(0.028, 12, 8), std(palette.ink, 0.3), { position: [0, y, 0.44] }),
    ),
    mesh(new SphereGeometry(0.13, 16, 12), std(palette.shirt, 0.8), {
      position: [0, 1.27, 0.3],
      scale: [1, 1, 0.6],
    }),
    group(
      { position: [0, 1.33, 0.42] },
      ...SIDES.map((side) =>
        mesh(new ConeGeometry(0.1, 0.2, 16), std(palette.ink, 0.6), {
          position: [side * 0.1, 0, 0],
          rotation: [0, 0, side * (Math.PI / 2)],
        }),
      ),
      mesh(new SphereGeometry(0.05, 12, 8), std(palette.ink, 0.6)),
    ),
  );

  if (modern) {
    // Badge et casque audio autour du cou
    root.add(
      mesh(new BoxGeometry(0.16, 0.2, 0.03), std(palette.yellow, 0.5), {
        position: [0.24, 0.98, 0.4],
        rotation: [0, 0.35, 0],
      }),
      mesh(new SphereGeometry(0.035, 12, 8), std(palette.ink), {
        position: [0.245, 1.01, 0.425],
        rotation: [0, 0.35, 0],
      }),
      mesh(new TorusGeometry(0.4, 0.045, 12, 40), std(palette.yellow, 0.4), {
        position: [0, 1.42, 0],
        rotation: [Math.PI / 2, 0, 0],
      }),
      ...SIDES.map((side) =>
        mesh(new SphereGeometry(0.11, 16, 12), std(palette.yellow, 0.4), {
          position: [side * 0.3, 1.36, 0.32],
          scale: [1, 1.2, 0.7],
        }),
      ),
    );
  }

  // Bras qui tient la canne
  const cane = group(
    { position: [0, -0.62, 0.06], rotation: [0.6, 0, 0.42] },
    mesh(new CylinderGeometry(0.032, 0.032, 1.25, 12), std(palette.cane, 0.5)),
  );
  if (modern) {
    for (const r of [0.14, 0.24]) {
      cane.add(
        mesh(
          new TorusGeometry(r, 0.022, 8, 24, Math.PI / 2),
          std(palette.yellow, 1, { emissive: palette.yellow, emissiveIntensity: 0.6 }),
          { position: [0, 0.66, 0], rotation: [0, 0, Math.PI / 4] },
        ),
      );
    }
  }
  const caneArm = group(
    { position: [-0.42, 1.26, 0], rotation: [-0.55, 0, -0.3] },
    mesh(new CapsuleGeometry(0.13, 0.36, 6, 16), cloth(palette.jacket), {
      position: [0, -0.26, 0],
    }),
    mesh(new CylinderGeometry(0.135, 0.135, 0.06, 16), std(palette.shirt, 0.8), {
      position: [0, -0.5, 0],
    }),
    mesh(new SphereGeometry(0.14, 20, 16), std(palette.skin, 0.5), { position: [0, -0.6, 0] }),
    cane,
  );

  // Bras levé vers le chapeau
  const arm = group(
    { position: [0.42, 1.26, 0.02], rotation: [0, 0, ARM_UP] },
    mesh(new CapsuleGeometry(0.13, 0.36, 6, 16), cloth(palette.jacket), {
      position: [0, 0.28, 0],
    }),
    group(
      { position: [0, 0.56, 0], rotation: [-0.25, 0, 1.2] },
      mesh(new CapsuleGeometry(0.125, 0.32, 6, 16), cloth(palette.jacket), {
        position: [0, 0.24, 0],
      }),
      mesh(new CylinderGeometry(0.13, 0.13, 0.06, 16), std(palette.shirt, 0.8), {
        position: [0, 0.48, 0],
      }),
      mesh(new SphereGeometry(0.14, 20, 16), std(palette.skin, 0.5), { position: [0, 0.6, 0] }),
    ),
  );
  root.add(caneArm, arm);

  // Tête
  const eyes = group(
    {},
    ...SIDES.map((side) =>
      group(
        { position: [side * 0.24, -0.02, 0.51] },
        mesh(new SphereGeometry(0.16, 24, 16), std(palette.eye, 0.2), { scale: [1, 1.1, 0.5] }),
        mesh(new SphereGeometry(0.115, 24, 16), std(palette.ink, 0.1), {
          position: [side * -0.015, -0.01, 0.055],
          scale: [1, 1.1, 0.5],
        }),
        mesh(new SphereGeometry(0.035, 12, 8), new MeshBasicMaterial({ color: palette.eye }), {
          position: [0.035, 0.045, 0.11],
        }),
      ),
    ),
  );
  const brows = group(
    {},
    ...SIDES.map((side) =>
      mesh(new CapsuleGeometry(0.04, 0.14, 6, 12), std(palette.ink, 0.7), {
        position: [side * 0.25, 0.23, 0.5],
        rotation: [0, 0, Math.PI / 2 + side * 0.25],
        scale: [1, 1, 0.6],
      }),
    ),
  );
  const mouth = mesh(new SphereGeometry(1, 16, 12), std(palette.mouth, 0.6), {
    position: [0, -0.34, 0.53],
  });
  mouth.visible = false;
  const smile = mesh(new TorusGeometry(0.07, 0.014, 8, 20, Math.PI), std(palette.ink), {
    position: [0, -0.31, 0.53],
    rotation: [0.2, 0, Math.PI],
  });
  const hat = group({ position: [0, HAT_Y, 0], rotation: [0, 0, -0.1] }, bowlerHat());

  const head = group(
    { position: [0, 1.95, 0] },
    mesh(new SphereGeometry(1, 48, 32), std(palette.skin, 0.5), { scale: [0.62, 0.57, 0.59] }),
    ...SIDES.map((side) =>
      mesh(new SphereGeometry(0.12, 16, 12), std(palette.skin, 0.5), {
        position: [side * 0.6, -0.06, 0],
      }),
    ),
    // Cheveux
    mesh(new SphereGeometry(1, 32, 24), std(palette.ink, 0.7), {
      position: [0, 0.07, -0.08],
      scale: [0.64, 0.58, 0.6],
    }),
    ...SIDES.map((side) =>
      mesh(new SphereGeometry(0.2, 16, 12), std(palette.ink, 0.7), {
        position: [side * 0.5, 0.16, 0.12],
        scale: [1, 1.2, 1],
      }),
    ),
    eyes,
    brows,
    // Nez, moustache, bouche, joues
    mesh(new SphereGeometry(0.06, 16, 12), std(palette.nose, 0.5), { position: [0, -0.14, 0.6] }),
    ...SIDES.map((side) =>
      mesh(new SphereGeometry(1, 16, 12), std(palette.ink, 0.7), {
        position: [side * 0.065, -0.23, 0.57],
        scale: [0.1, 0.065, 0.05],
      }),
    ),
    mouth,
    smile,
    ...SIDES.map((side) =>
      mesh(
        new SphereGeometry(1, 16, 12),
        std(palette.blush, 1, { transparent: true, opacity: 0.55 }),
        {
          position: [side * 0.4, -0.2, 0.42],
          rotation: [0, side * 0.7, 0],
          scale: [0.12, 0.08, 0.02],
        },
      ),
    ),
    hat,
  );
  root.add(head);

  // Poids lissés : coup de chapeau, inclinaison, salut, rire, surprise, danse
  const w = { tip: 0, lean: 0, wave: 0, happy: 0, surprised: 0, dance: 0 };

  const update: CharlotFigure["update"] = (m, t, dt, reducedMotion) => {
    const ease = 1 - Math.exp(-10 * dt);
    w.tip += (m.tip - w.tip) * ease;
    w.lean += (m.lean - w.lean) * ease;
    w.wave += (m.wave - w.wave) * ease;
    w.happy += ((m.mood === "happy" ? 1 : 0) - w.happy) * ease;
    w.surprised += ((m.mood === "surprised" ? 1 : 0) - w.surprised) * ease;
    w.dance += ((m.mood === "dance" ? 1 : 0) - w.dance) * ease;
    m.squash *= Math.exp(-6 * dt);

    const breathe = reducedMotion ? 0 : Math.sin(t * 2) * 0.012;
    root.scale.set(1 + m.squash * 0.1, 1 + breathe - m.squash * 0.14, 1 + m.squash * 0.1);
    root.position.y = reducedMotion
      ? 0
      : Math.abs(Math.sin(t * 12)) * 0.07 * w.happy + Math.abs(Math.sin(t * 7)) * 0.14 * w.dance;
    root.rotation.z = reducedMotion
      ? -w.lean * 0.22
      : -w.lean * 0.22 + Math.sin(t * 7) * 0.17 * w.dance;
    root.rotation.y = reducedMotion ? 0 : Math.sin(t * 3.5) * 0.55 * w.dance;
    root.rotation.x = -0.1 * w.surprised;

    head.rotation.y += (m.lookX * 0.45 - head.rotation.y) * ease;
    head.rotation.x = -m.lookY * 0.2 - 0.18 * w.happy;
    head.rotation.z =
      (reducedMotion ? 0 : Math.sin(t * 1.3) * 0.035) +
      w.lean * 0.12 +
      (reducedMotion ? 0 : Math.sin(t * 14) * 0.05 * w.happy);

    hat.position.set(w.tip * 0.14, HAT_Y + w.tip * 0.3 + w.surprised * 0.32, 0);
    hat.rotation.z = -0.1 - w.tip * 0.45;
    arm.rotation.z = ARM_UP + w.tip * 0.18 + (reducedMotion ? 0 : Math.sin(t * 10) * 0.28 * w.wave);
    caneArm.rotation.z =
      -0.3 - (reducedMotion ? 0 : Math.abs(Math.sin(t * 7)) * 0.9 * w.dance) - 0.5 * w.surprised;

    const open = !reducedMotion && t % 3.6 < 0.13 ? 0.1 : 1;
    eyes.scale.set(1 + 0.12 * w.surprised, open * (1 - 0.62 * w.happy + 0.22 * w.surprised), 1);
    brows.position.y = 0.09 * w.surprised + 0.04 * w.happy;
    const talking = w.happy + w.surprised;
    smile.visible = talking < 0.3;
    mouth.visible = talking >= 0.3;
    mouth.scale.set(0.05 + 0.07 * w.happy, 0.03 + 0.05 * w.happy + 0.07 * w.surprised, 0.03);
  };

  return { root, update };
}
