import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Button from "react-bootstrap/Button";
import Col from "react-bootstrap/Col";
import Form from "react-bootstrap/Form";
import Row from "react-bootstrap/Row";
import Spinner from "react-bootstrap/Spinner";
import { api } from "../api/client";
import type { ActivityPayload, Product } from "../api/types";
import { useI18n } from "../i18n/useI18n";
import { todayIso } from "../utils/dates";
import { errorMessage, fieldErrors } from "../utils/messages";
import { COUNT_FIELDS, OTHER_PRODUCT, validateActivity } from "../utils/validateActivity";
import type { ActivityErrors, ActivityFormValues } from "../utils/validateActivity";
import ErrorState from "./ErrorState";
import LoadingState from "./LoadingState";
import SpotInput from "./SpotInput";
import { useMascot } from "./mascot/useMascot";

const emptyValues = (): ActivityFormValues => ({
  date: todayIso(),
  endDate: todayIso(),
  timeBegin: "",
  timeEnd: "",
  spotName: "",
  spotAdress: "",
  nbBathers: "0",
  nbFishingBoat: "0",
  nbPleasureBoat: "0",
  nbSailBoat: "0",
  products: [],
  detectedProducts: [],
  detectedOther: "",
});

/** Champs du serveur -> champs du formulaire (les dates sont regroupées). */
const SERVER_FIELD: Record<string, keyof ActivityErrors> = {
  dateBegin: "timeBegin",
  dateEnd: "timeEnd",
};

interface Props {
  /** Envoi de l'activité (remplaçable dans les tests). */
  submit?: (payload: ActivityPayload) => Promise<unknown>;
  onSaved?: () => void;
  onError?: (err: unknown) => void;
  /** Valeurs de départ (modification d'une activité existante). */
  initialValues?: ActivityFormValues;
  /** Texte du bouton d'envoi. */
  submitLabel?: string;
}

/** Formulaire d'enregistrement (ou de modification) d'une session. */
export default function ActivityForm({
  submit = api.addActivity,
  onSaved,
  onError,
  initialValues,
  submitLabel,
}: Props) {
  const { locale, t, productLabel } = useI18n();
  const mascot = useMascot();
  const [values, setValues] = useState<ActivityFormValues>(() => initialValues ?? emptyValues());
  const [errors, setErrors] = useState<ActivityErrors>({});
  const [products, setProducts] = useState<Product[] | null>(null);
  const [rawLoadError, setRawLoadError] = useState<unknown>(null);
  const [sending, setSending] = useState(false);

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    api
      .products()
      .then(({ products }) => setProducts(products))
      .catch((err) => setRawLoadError(err));
  }, [attempt]);
  const loadProducts = () => {
    setRawLoadError(null);
    setAttempt((a) => a + 1);
  };
  const loadError = rawLoadError ? errorMessage(rawLoadError, t.errors) : null;

  const set = <K extends keyof ActivityFormValues>(key: K, value: ActivityFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const toggle = (key: "products" | "detectedProducts", name: string, checked: boolean) =>
    set(key, checked ? [...values[key], name] : values[key].filter((p) => p !== name));

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const result = validateActivity(values, t.validation);
    if (result.errors) {
      setErrors(result.errors);
      mascot.publish({ type: "formInvalid", count: Object.keys(result.errors).length });
      const first = Object.keys(result.errors)[0];
      document.getElementById(first)?.focus();
      return;
    }
    setSending(true);
    // Pas de conseil ni de rappel pendant l'envoi (seuls validation et succès)
    mascot.setBusy(true);
    try {
      await submit(result.payload);
      // Nouvelle session : formulaire vidé ; modification : valeurs gardées
      if (!initialValues) setValues(emptyValues());
      setErrors({});
      onSaved?.();
    } catch (err) {
      const fields = fieldErrors(err, locale);
      const count = Object.keys(fields).length;
      mascot.publish(count ? { type: "formInvalid", count } : { type: "saveFailed" });
      setErrors(
        Object.fromEntries(
          Object.entries(fields).map(([f, m]) => [SERVER_FIELD[f] ?? f, m]),
        ) as ActivityErrors,
      );
      onError?.(err);
    } finally {
      mascot.setBusy(false);
      setSending(false);
    }
  }

  const used = products?.filter((p) => p.category === "utilise") ?? [];
  const detected = products?.filter((p) => p.category === "detecte") ?? [];

  return (
    <Form noValidate onSubmit={handleSubmit} aria-label={t.activityForm.formAriaLabel}>
      <fieldset className="mb-4">
        <legend className="h5">{t.activityForm.whenLegend}</legend>
        <Row>
          <Form.Group as={Col} xs={12} sm={4} className="mb-3" controlId="date">
            <Form.Label>{t.activityForm.date}</Form.Label>
            <Form.Control
              type="date"
              value={values.date}
              max={todayIso()}
              required
              isInvalid={Boolean(errors.date)}
              onChange={(e) => {
                const nextDate = e.target.value;
                setValues((current) => ({
                  ...current,
                  date: nextDate,
                  endDate: current.endDate === current.date ? nextDate : current.endDate,
                }));
                setErrors((current) => ({ ...current, date: undefined, endDate: undefined }));
              }}
            />
            <Form.Control.Feedback type="invalid">{errors.date}</Form.Control.Feedback>
          </Form.Group>
          <Form.Group as={Col} xs={6} sm={4} className="mb-3" controlId="timeBegin">
            <Form.Label>{t.activityForm.timeBegin}</Form.Label>
            <Form.Control
              type="time"
              value={values.timeBegin}
              required
              isInvalid={Boolean(errors.timeBegin)}
              onChange={(e) => set("timeBegin", e.target.value)}
            />
            <Form.Control.Feedback type="invalid">{errors.timeBegin}</Form.Control.Feedback>
          </Form.Group>
          <Form.Group as={Col} xs={12} sm={4} className="mb-3" controlId="endDate">
            <Form.Label>{t.activityForm.endDate}</Form.Label>
            <Form.Control
              type="date"
              value={values.endDate || values.date}
              min={values.date}
              max={todayIso()}
              required
              isInvalid={Boolean(errors.endDate)}
              onChange={(e) => set("endDate", e.target.value)}
            />
            <Form.Control.Feedback type="invalid">{errors.endDate}</Form.Control.Feedback>
          </Form.Group>
          <Form.Group as={Col} xs={6} sm={4} className="mb-3" controlId="timeEnd">
            <Form.Label>{t.activityForm.timeEnd}</Form.Label>
            <Form.Control
              type="time"
              value={values.timeEnd}
              required
              isInvalid={Boolean(errors.timeEnd)}
              onChange={(e) => set("timeEnd", e.target.value)}
            />
            <Form.Control.Feedback type="invalid">{errors.timeEnd}</Form.Control.Feedback>
          </Form.Group>
        </Row>
      </fieldset>

      <fieldset className="mb-4">
        <legend className="h5">{t.activityForm.whereLegend}</legend>
        <Row>
          <Col xs={12} md={6}>
            <SpotInput
              value={values.spotName}
              error={errors.spotName}
              onChange={(name, spot) => {
                set("spotName", name);
                if (spot && !values.spotAdress) set("spotAdress", spot.address);
              }}
            />
          </Col>
          <Form.Group as={Col} xs={12} md={6} className="mb-3" controlId="spotAdress">
            <Form.Label>{t.activityForm.spotAddress}</Form.Label>
            <Form.Control
              value={values.spotAdress}
              maxLength={126}
              required
              isInvalid={Boolean(errors.spotAdress)}
              onChange={(e) => set("spotAdress", e.target.value)}
            />
            <Form.Control.Feedback type="invalid">{errors.spotAdress}</Form.Control.Feedback>
          </Form.Group>
        </Row>
      </fieldset>

      <fieldset className="mb-4">
        <legend className="h5">{t.activityForm.attendanceLegend}</legend>
        <Row>
          {COUNT_FIELDS.map((field) => (
            <Form.Group key={field} as={Col} xs={6} md={3} className="mb-3" controlId={field}>
              <Form.Label>{t.activityForm.counts[field]}</Form.Label>
              <Form.Control
                type="number"
                inputMode="numeric"
                min={0}
                max={100000}
                step={1}
                value={values[field]}
                isInvalid={Boolean(errors[field])}
                onChange={(e) => set(field, e.target.value)}
              />
              <Form.Control.Feedback type="invalid">{errors[field]}</Form.Control.Feedback>
            </Form.Group>
          ))}
        </Row>
      </fieldset>

      {loadError && <ErrorState message={loadError} onRetry={loadProducts} />}
      {!products && !loadError && <LoadingState label={t.common.loadingProducts} />}
      {products && (
        <Row>
          <Col xs={12} md={6}>
            <fieldset className="mb-4">
              <legend className="h5">{t.activityForm.usedLegend}</legend>
              {used.map((p) => (
                <Form.Check
                  key={p.id}
                  id={`utilise-${p.id}`}
                  label={productLabel(p.name)}
                  checked={values.products.includes(p.name)}
                  onChange={(e) => toggle("products", p.name, e.target.checked)}
                />
              ))}
            </fieldset>
          </Col>
          <Col xs={12} md={6}>
            <fieldset className="mb-4">
              <legend className="h5">{t.activityForm.detectedLegend}</legend>
              {detected.map((p) => (
                <Form.Check
                  key={p.id}
                  id={`detecte-${p.id}`}
                  label={productLabel(p.name)}
                  checked={values.detectedProducts.includes(p.name)}
                  onChange={(e) => toggle("detectedProducts", p.name, e.target.checked)}
                />
              ))}
              {values.detectedProducts.includes(OTHER_PRODUCT) && (
                <Form.Group className="mt-2" controlId="detectedOther">
                  <Form.Label>{t.activityForm.otherLabel}</Form.Label>
                  <Form.Control
                    value={values.detectedOther}
                    maxLength={255}
                    isInvalid={Boolean(errors.detectedOther)}
                    onChange={(e) => set("detectedOther", e.target.value)}
                  />
                  <Form.Control.Feedback type="invalid">
                    {errors.detectedOther}
                  </Form.Control.Feedback>
                </Form.Group>
              )}
            </fieldset>
          </Col>
        </Row>
      )}

      {/* Sans la liste des produits, les cases ne peuvent pas être cochées :
          l'envoi attend qu'elle soit chargée. */}
      <Button
        type="submit"
        disabled={sending || !products}
        aria-describedby={!products ? "aide-envoi" : undefined}
        className="px-4"
      >
        {sending && <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />}
        {submitLabel ?? t.activityForm.submit}
      </Button>
      {!products && (
        <Form.Text id="aide-envoi" className="d-block mt-2">
          {t.activityForm.productsUnavailable}
        </Form.Text>
      )}
    </Form>
  );
}
