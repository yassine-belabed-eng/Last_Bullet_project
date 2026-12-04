// Scène 3D de la mascotte en three.js pur : rendu, éclairage, plancher,
// ombre au sol et boucle d'animation. Aucune ressource n'est téléchargée :
// textures dessinées dans un canvas, environnement généré localement.
import {
  ACESFilmicToneMapping,
  AmbientLight,
  CanvasTexture,
  CylinderGeometry,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  Texture,
  WebGLRenderer,
} from "three";
import type { Material } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildCharlot } from "./buildCharlot";
import type { Era, StageControls } from "./motion";
import { palette } from "./palette";

export interface MascotScene {
  /** Faux : plus aucune image n'est dessinée (élément hors écran). */
  setActive: (active: boolean) => void;
  dispose: () => void;
}

export interface MascotSceneOptions {
  era: Era;
  controls: StageControls;
  reducedMotion: boolean;
}

/** Plancher en bois peint, dessiné une fois. */
function woodTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = palette.wood;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? "rgba(255,220,170,0.08)" : "rgba(40,20,5,0.1)";
      ctx.fillRect(i * 64, 0, 64, 512);
      ctx.fillStyle = palette.woodDark;
      ctx.fillRect(i * 64, 0, 3, 512);
      for (let g = 0; g < 14; g++) {
        ctx.fillStyle = "rgba(50,25,8,0.12)";
        ctx.fillRect(
          i * 64 + 8 + ((g * 37) % 48),
          (g * 91 + i * 53) % 512,
          2,
          60 + ((g * 29) % 80),
        );
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

/** Ombre douce sous la figurine (dégradé radial). */
function shadowTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "rgba(0,0,0,0.85)");
    gradient.addColorStop(0.45, "rgba(0,0,0,0.35)");
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }
  return new CanvasTexture(canvas);
}

/**
 * Crée la scène dans le canvas donné.
 * Lève une erreur si WebGL n'est pas disponible (l'appelant affiche alors
 * une alternative textuelle).
 */
export function createMascotScene(
  canvas: HTMLCanvasElement,
  { era, controls, reducedMotion }: MascotSceneOptions,
): MascotScene {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const environment = new RoomEnvironment();
  const envMap = pmrem.fromScene(environment, 0.04).texture;
  environment.dispose();
  scene.environment = envMap;
  scene.environmentIntensity = 0.6;

  const camera = new PerspectiveCamera(28, 1, 0.1, 100);
  camera.position.set(0, 1.75, 8.2);
  camera.lookAt(0, 1.45, 0);

  // Éclairage chaud (repris de la scène d'origine)
  scene.add(new AmbientLight(0xffffff, 0.55));
  const key = new DirectionalLight("#fff1d6", 2.2);
  key.position.set(3, 6, 5);
  const rim = new DirectionalLight("#ffb056", 1.6);
  rim.position.set(-5, 3, -4);
  scene.add(key, rim);

  const textures: Texture[] = [woodTexture(), shadowTexture()];
  const floor = new Mesh(
    new CylinderGeometry(1.45, 1.55, 0.18, 64),
    new MeshStandardMaterial({ map: textures[0], roughness: 0.55 }),
  );
  floor.position.set(0, -0.09, 0);
  const shadow = new Mesh(
    new PlaneGeometry(4, 4),
    new MeshBasicMaterial({
      map: textures[1],
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  scene.add(floor, shadow);

  // Plateau tournant : la figurine pivote quand on la fait glisser
  const figure = buildCharlot(era);
  const turntable = new Group();
  turntable.add(figure.root);
  scene.add(turntable);

  // Pointeur normalisé (-1..1) au-dessus du canvas : la tête le suit
  const pointer = { x: 0, y: 0 };
  const onPointerMove = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
  };
  const onPointerLeave = () => {
    pointer.x = 0;
    pointer.y = 0;
  };
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerleave", onPointerLeave);

  const resize = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
  observer?.observe(canvas);
  resize();

  let frame = 0;
  let last = performance.now();
  let elapsed = 0;

  const render = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    elapsed += dt;
    const motion = controls.motion;
    motion.lookX = reducedMotion ? 0 : pointer.x;
    motion.lookY = reducedMotion ? 0 : pointer.y;
    // Relâché, il se retourne doucement vers le public
    if (!controls.dragging) controls.spin *= Math.exp(-0.9 * dt);
    turntable.rotation.y += (controls.spin - turntable.rotation.y) * (1 - Math.exp(-12 * dt));
    turntable.position.y = motion.squash * 0.25;
    figure.update(motion, elapsed, dt, reducedMotion);
    renderer.render(scene, camera);
    frame = requestAnimationFrame(render);
  };

  const setActive = (active: boolean) => {
    if (active && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(render);
    } else if (!active && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  const dispose = () => {
    setActive(false);
    observer?.disconnect();
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerleave", onPointerLeave);
    const materials = new Set<Material>();
    scene.traverse((object) => {
      if (object instanceof Mesh) {
        object.geometry.dispose();
        const material = object.material as Material | Material[];
        (Array.isArray(material) ? material : [material]).forEach((m) => materials.add(m));
      }
    });
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
    envMap.dispose();
    pmrem.dispose();
    renderer.dispose();
  };

  // Première image, même si la scène démarre hors écran
  renderer.render(scene, camera);
  return { setActive, dispose };
}
