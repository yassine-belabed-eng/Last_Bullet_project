import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import Modal from "react-bootstrap/Modal";
import { useI18n } from "../../i18n/useI18n";
import type { MascotLevel } from "./mascotStore";
import { useMascot, useMascotState } from "./useMascot";

const LEVELS: readonly MascotLevel[] = ["discreet", "normal", "talkative"];

/** Réglages de la mascotte (enregistrés dans le navigateur). */
export function MascotSettings({ show, onHide }: { show: boolean; onHide: () => void }) {
  const { t } = useI18n();
  const store = useMascot();
  const { preferences } = useMascotState();

  return (
    <Modal
      show={show}
      onHide={onHide}
      centered
      className="sc-mascot-settings"
      aria-labelledby="sc-mascot-settings-title"
    >
      <Modal.Header closeButton closeLabel={t.common.close}>
        <Modal.Title as="h2" className="h5" id="sc-mascot-settings-title">
          {t.mascot.settingsTitle}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="text-body-secondary">{t.mascot.settingsDescription}</p>
        <Form.Check
          type="switch"
          role="switch"
          id="sc-mascot-visible"
          className="mb-2"
          label={t.mascot.visibleLabel}
          checked={preferences.visible}
          onChange={(e) => store.updatePreferences({ visible: e.target.checked })}
        />
        <Form.Check
          type="switch"
          role="switch"
          id="sc-mascot-muted"
          className="mb-3"
          label={t.mascot.mutedLabel}
          checked={preferences.muted}
          onChange={(e) => store.updatePreferences({ muted: e.target.checked })}
        />
        <fieldset className="mb-3">
          <legend className="fs-6 fw-semibold">{t.mascot.frequencyLegend}</legend>
          {LEVELS.map((level) => (
            <Form.Check
              key={level}
              type="radio"
              id={`sc-mascot-level-${level}`}
              name="sc-mascot-level"
              className="mb-2"
              checked={preferences.level === level}
              onChange={() => store.updatePreferences({ level })}
              label={
                <>
                  <span className="d-block">{t.mascot.levels[level].title}</span>
                  <small className="d-block text-body-secondary">
                    {t.mascot.levels[level].description}
                  </small>
                </>
              }
            />
          ))}
        </fieldset>
        <Form.Check
          type="switch"
          role="switch"
          id="sc-mascot-clippy"
          className="mb-3"
          aria-describedby="sc-mascot-clippy-help"
          label={t.mascot.clippyLabel}
          checked={preferences.clippyMode}
          onChange={(e) => store.updatePreferences({ clippyMode: e.target.checked })}
        />
        <Form.Text id="sc-mascot-clippy-help" className="d-block mb-3 mt-n2">
          {t.mascot.clippyHelp}
        </Form.Text>
        <Button
          className="w-100"
          onClick={() => {
            store.reactivate();
            onHide();
          }}
        >
          {t.mascot.reactivate}
        </Button>
      </Modal.Body>
    </Modal>
  );
}
