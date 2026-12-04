import { lazy, Suspense, useCallback, useEffect, useId, useRef, useState } from "react";
import type { PointerEvent, ReactNode } from "react";
import Button from "react-bootstrap/Button";
import { useInView } from "../../hooks/useInView";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { useI18n } from "../../i18n/useI18n";
import type { MascotKind } from "./mascotStore";
import { createStageControls } from "./three/motion";
import { MascotErrorBoundary } from "./MascotErrorBoundary";
import { useMascot, useMascotState } from "./useMascot";

// three.js n'est téléchargé que lorsque la mascotte est affichée
const MascotStage = lazy(() => import("./three/MascotStage"));

type Gesture = "salute" | "laugh" | "surprised" | "wave" | "dance";

/** Geste joué à l'arrivée d'un message, selon son type. */
const GESTURE: Record<MascotKind, Gesture> = {
  validation: "surprised",
  success: "laugh",
  inactivity: "salute",
  clippy: "salute",
  welcome: "wave",
  navigation: "wave",
  manual: "wave",
};

/** Gestes des répliques au clic (même ordre que t.mascot.clicks). */
const CLICK_GESTURES: readonly Gesture[] = ["salute", "laugh", "dance"];

/**
 * Figurine 3D : un vrai bouton (clic, Entrée ou Espace pour la faire réagir,
 * glisser pour la faire tourner). Le bouton ne contient que le dessin : les
 * messages et leurs liens sont rendus à côté, jamais à l'intérieur.
 */
export function MascotFigure({ children }: { children?: ReactNode }) {
  const { t } = useI18n();
  const store = useMascot();
  const { preferences, message } = useMascotState();
  const reducedMotion = useReducedMotion();
  const box = useRef<HTMLButtonElement>(null);
  const inView = useInView(box);
  const controls = useRef(createStageControls());
  const drag = useRef({ x: 0, moved: 0, active: false });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clicks = useRef(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const descriptionId = useId();

  const animate = useCallback((gesture: Gesture, ms = 2600) => {
    const m = controls.current.motion;
    timers.current.forEach(clearTimeout);
    m.tip = gesture === "salute" ? 1 : 0;
    m.wave = gesture === "wave" ? 1 : 0;
    m.mood =
      gesture === "laugh"
        ? "happy"
        : gesture === "surprised"
          ? "surprised"
          : gesture === "dance"
            ? "dance"
            : "idle";
    m.squash = 1;
    timers.current = [
      setTimeout(
        () => {
          m.tip = 0;
          m.wave = 0;
          m.mood = "idle";
        },
        gesture === "dance" ? ms : Math.min(ms, 1400),
      ),
    ];
  }, []);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Chaque nouveau message déclenche un geste
  const messageId = message?.id;
  const messageKind = message?.kind;
  const messageType = message?.event.type;
  useEffect(() => {
    if (messageId === undefined || !messageKind) return;
    if (messageType === "dance") animate("dance", 3200);
    else if (messageType !== "reaction") animate(GESTURE[messageKind]);
  }, [messageId, messageKind, messageType, animate]);

  const react = () => {
    const index = clicks.current;
    clicks.current += 1;
    animate(CLICK_GESTURES[index % CLICK_GESTURES.length] ?? "wave");
    if (!preferences.muted) store.publish({ type: "reaction", index });
  };

  const dance = () => {
    // Silencieuse : elle danse sans parler
    if (preferences.muted) animate("dance", 3200);
    else store.publish({ type: "dance" });
  };

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    drag.current = { x: e.clientX, moved: 0, active: true };
    controls.current.dragging = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (!drag.current.active) return;
    const dx = e.clientX - drag.current.x;
    drag.current.x = e.clientX;
    drag.current.moved += Math.abs(dx);
    controls.current.spin += dx * 0.012;
  };
  const onPointerUp = () => {
    drag.current.active = false;
    controls.current.dragging = false;
  };
  // Le clic (souris, Entrée, Espace) fait réagir, sauf à la fin d'un glisser
  const onClick = () => {
    if (drag.current.moved >= 6) {
      drag.current.moved = 0;
      return;
    }
    react();
  };

  const onReady = useCallback(() => setReady(true), []);
  const onError = useCallback(() => setFailed(true), []);
  const unavailable = <p className="sc-mascot-fallback mb-0">{t.mascot.unavailable}</p>;

  return (
    <div className="sc-mascot-figure-wrap">
      <button
        ref={box}
        type="button"
        className="sc-mascot-figure"
        aria-label={t.mascot.figureLabel}
        aria-describedby={descriptionId}
        title={t.mascot.figureHint}
        data-scene-ready={ready ? "" : undefined}
        onClick={onClick}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {failed ? (
          unavailable
        ) : (
          <MascotErrorBoundary fallback={unavailable}>
            <Suspense fallback={null}>
              <MascotStage
                era="2026"
                active={inView}
                reducedMotion={reducedMotion}
                controls={controls}
                onReady={onReady}
                onError={onError}
              />
            </Suspense>
          </MascotErrorBoundary>
        )}
      </button>
      <p id={descriptionId} className="visually-hidden">
        {t.mascot.textAlternative} {t.mascot.figureHint}
      </p>
      <div className="sc-mascot-toolbar">
        <Button variant="light" size="sm" className="border" onClick={dance}>
          {t.mascot.dance}
        </Button>
        {children}
      </div>
    </div>
  );
}
