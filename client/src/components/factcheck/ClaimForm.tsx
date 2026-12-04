import { useId, useState } from "react";
import type { FormEvent } from "react";
import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import Spinner from "react-bootstrap/Spinner";
import { useI18n } from "../../i18n/useI18n";
import { fill } from "./format";

interface Props {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  submitting: boolean;
  /** Analyse impossible (déconnecté ou service non configuré). */
  disabled: boolean;
  min: number;
  max: number;
}

/** Zone de saisie, compteur, exemples et bouton « Analyser ». */
export default function ClaimForm({
  value,
  onChange,
  onSubmit,
  submitting,
  disabled,
  min,
  max,
}: Props) {
  const { t } = useI18n();
  const f = t.factCheck;
  const id = useId();
  const [touched, setTouched] = useState(false);
  const length = value.trim().length;
  const tooShort = length < min;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!tooShort && !submitting && !disabled) onSubmit();
  }

  return (
    <Form noValidate onSubmit={handleSubmit}>
      <Form.Group className="mb-2" controlId={`${id}-claim`}>
        <Form.Label className="fw-semibold">{f.claimLabel}</Form.Label>
        <Form.Control
          as="textarea"
          dir="auto"
          rows={6}
          value={value}
          maxLength={max}
          placeholder={f.claimPlaceholder}
          onChange={(e) => onChange(e.target.value)}
          isInvalid={touched && tooShort}
          aria-describedby={`${id}-count`}
          disabled={submitting}
        />
        <Form.Control.Feedback type="invalid">{fill(f.tooShort, { min })}</Form.Control.Feedback>
        <Form.Text id={`${id}-count`} className="d-block text-end">
          {fill(f.charCount, { count: value.length, max })}
        </Form.Text>
      </Form.Group>

      <div className="mb-3">
        <p className="small text-body-secondary mb-1">{f.examplesTitle}</p>
        <div className="d-flex flex-wrap gap-2">
          {f.examples.map((ex) => (
            <Button
              key={ex.label}
              size="sm"
              variant="outline-secondary"
              disabled={submitting}
              onClick={() => {
                onChange(ex.claim);
                setTouched(false);
              }}
            >
              {ex.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="d-flex flex-wrap align-items-center gap-3">
        <Button type="submit" size="lg" disabled={submitting || disabled}>
          {submitting ? (
            <>
              <Spinner animation="border" size="sm" aria-hidden="true" className="me-2" />
              {f.analyzing}
            </>
          ) : (
            f.analyze
          )}
        </Button>
        {submitting && (
          <span className="small text-body-secondary" role="status">
            {f.analyzingHint}
          </span>
        )}
      </div>
    </Form>
  );
}
