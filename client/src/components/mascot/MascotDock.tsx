import { useEffect, useState } from "react";
import Button from "react-bootstrap/Button";
import { useI18n } from "../../i18n/useI18n";
import "../../styles/mascot.css";
import { MascotFigure } from "./MascotFigure";
import { MascotMessage } from "./MascotMessage";
import { describeMascotEvent } from "./mascotMessages";
import { isEphemeral } from "./mascotStore";
import { MascotSettings } from "./MascotSettings";
import { SpeechBubble } from "./SpeechBubble";
import { useMascot, useMascotState } from "./useMascot";

/** Durée d'affichage (ms), suspendue au survol ou au focus ; plus courte pour une réplique. */
const MESSAGE_MS = 12000;
const EPHEMERAL_MS = 4000;

/**
 * Mascotte flottante, en bas côté début de ligne (à gauche en français, à
 * droite en arabe) : à l'opposé des notifications.
 */
export default function MascotDock() {
  const { t } = useI18n();
  const store = useMascot();
  const { preferences, message } = useMascotState();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paused, setPaused] = useState(false);

  // Le message disparaît seul, sauf pendant que l'utilisateur le lit
  useEffect(() => {
    if (!message || paused) return;
    const id = setTimeout(
      () => store.dismiss(),
      isEphemeral(message.event) ? EPHEMERAL_MS : MESSAGE_MS,
    );
    return () => clearTimeout(id);
  }, [message, paused, store]);

  const shown = message && preferences.visible && !preferences.muted ? message : null;
  const content = shown ? describeMascotEvent(shown.event, t) : null;

  return (
    <aside
      className="sc-mascot"
      aria-label={t.mascot.regionLabel}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false);
      }}
    >
      {/* Région annoncée par les lecteurs d'écran (toujours présente) */}
      <div className="visually-hidden" role="status" aria-live="polite">
        {content?.text}
      </div>

      {preferences.visible ? (
        <>
          {content && (
            <SpeechBubble
              key={shown?.id}
              closeLabel={t.mascot.closeMessage}
              onClose={store.dismiss}
            >
              <MascotMessage {...content} onNavigate={store.dismiss} />
            </SpeechBubble>
          )}
          <MascotFigure>
            <Button
              variant="light"
              size="sm"
              className="border"
              onClick={() => setSettingsOpen(true)}
            >
              {t.mascot.settings}
            </Button>
          </MascotFigure>
        </>
      ) : (
        <Button
          variant="light"
          size="sm"
          className="border shadow-sm"
          onClick={() => store.updatePreferences({ visible: true })}
        >
          {t.mascot.show}
        </Button>
      )}

      <MascotSettings show={settingsOpen} onHide={() => setSettingsOpen(false)} />
    </aside>
  );
}
