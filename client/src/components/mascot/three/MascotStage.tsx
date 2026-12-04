import { useEffect, useRef } from "react";
import { createMascotScene } from "./createMascotScene";
import type { MascotScene } from "./createMascotScene";
import type { Era, StageControls } from "./motion";

export interface MascotStageProps {
  era: Era;
  /** Faux : la scène n'est plus dessinée (hors écran). */
  active: boolean;
  reducedMotion: boolean;
  /** Commandes partagées avec l'interface (lues seulement dans l'effet). */
  controls: { readonly current: StageControls };
  onReady: () => void;
  /** WebGL indisponible : l'appelant affiche une alternative. */
  onError: (error: unknown) => void;
}

/**
 * Canvas de la mascotte. Ce module (et three.js) est chargé à la demande :
 * il reste hors du bundle principal.
 */
export default function MascotStage({
  era,
  active,
  reducedMotion,
  controls,
  onReady,
  onError,
}: MascotStageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<MascotScene | null>(null);
  const activeRef = useRef(active);

  useEffect(() => {
    activeRef.current = active;
    sceneRef.current?.setActive(active);
  }, [active]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let scene: MascotScene;
    try {
      scene = createMascotScene(canvas, { era, controls: controls.current, reducedMotion });
    } catch (err) {
      onError(err);
      return;
    }
    sceneRef.current = scene;
    scene.setActive(activeRef.current);
    onReady();
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, [era, controls, reducedMotion, onReady, onError]);

  return <canvas ref={canvasRef} className="sc-mascot-canvas" aria-hidden="true" />;
}
