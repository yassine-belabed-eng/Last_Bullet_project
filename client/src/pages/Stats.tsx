import { useMemo, useState } from "react";
import Col from "react-bootstrap/Col";
import Form from "react-bootstrap/Form";
import Row from "react-bootstrap/Row";
import Button from "react-bootstrap/Button";
import Card from "react-bootstrap/Card";
import type { ChartData } from "chart.js";
import { Link } from "react-router-dom";
import { api, EXPORT_CSV_URL } from "../api/client";
import type { PollutionComment, ProductCategory, StatsFilter } from "../api/types";
import { useAuth } from "../auth/useAuth";
import ChartCard from "../components/ChartCard";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import { COLORS } from "../utils/chartColors";
import { useApi } from "../hooks/useApi";
import { usePageMeta } from "../hooks/usePageMeta";
import { useI18n } from "../i18n/useI18n";
import { formatIsoDay, formatMonth } from "../utils/dates";

type BarData = ChartData<"bar", (number | null)[], string>;

interface ProductRecord {
  product: string;
  category: ProductCategory;
  count: number;
}

/** Produits d'un groupe -> deux séries (utilisés / observés), triées par nombre. */
function productChart(
  records: ProductRecord[],
  usedLabel: string,
  detectedLabel: string,
  productLabel: (name: string) => string,
): BarData {
  const totals = new Map<string, { category: ProductCategory; count: number }>();
  for (const r of records) {
    const prev = totals.get(r.product);
    totals.set(r.product, { category: r.category, count: (prev?.count ?? 0) + r.count });
  }
  const rows = [...totals.entries()].sort((a, b) => b[1].count - a[1].count);
  return {
    labels: rows.map(([name]) => productLabel(name)),
    datasets: [
      {
        label: usedLabel,
        data: rows.map(([, v]) => (v.category === "utilise" ? v.count : null)),
        backgroundColor: COLORS.blue,
      },
      {
        label: detectedLabel,
        data: rows.map(([, v]) => (v.category === "detecte" ? v.count : null)),
        backgroundColor: COLORS.orange,
      },
    ],
  };
}

/** Liste de choix d'un filtre (spot ou utilisateur). */
function FilterSelect({
  id,
  label,
  allLabel,
  options,
  value,
  onChange,
}: {
  id: string;
  label: string;
  allLabel: string;
  options: { id: number; name: string }[];
  value: number | "all";
  onChange: (v: number | "all") => void;
}) {
  return (
    <Form.Group controlId={id} className="d-flex align-items-center gap-2">
      <Form.Label className="mb-0 text-nowrap">{label}</Form.Label>
      <Form.Select
        size="sm"
        value={value}
        onChange={(e) => onChange(e.target.value === "all" ? "all" : Number(e.target.value))}
      >
        <option value="all">{allLabel}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </Form.Select>
    </Form.Group>
  );
}

function uniqueBy<T>(items: T[], key: (t: T) => number, name: (t: T) => string, locale: string) {
  const map = new Map<number, string>();
  for (const i of items) map.set(key(i), name(i));
  return [...map.entries()]
    .map(([id, n]) => ({ id, name: n }))
    .sort((a, b) => a.name.localeCompare(b.name, locale));
}

/** Barre de filtres commune : plage (liste de l'API /spots) et période. */
function StatsFilters({
  filter,
  onChange,
  invalid,
}: {
  filter: { spotId: number | "all"; from: string; to: string };
  onChange: (f: { spotId: number | "all"; from: string; to: string }) => void;
  invalid: boolean;
}) {
  const { locale, t } = useI18n();
  const spots = useApi(api.spots);
  const options = useMemo(
    () =>
      (spots.data?.spots ?? [])
        .map((s) => ({ id: s.id, name: s.name }))
        .sort((a, b) => a.name.localeCompare(b.name, locale)),
    [spots.data, locale],
  );
  const active = filter.spotId !== "all" || filter.from || filter.to;
  return (
    <section aria-label={t.stats.filtersLabel} className="sc-stats-filters mb-4">
      <Row className="g-2 align-items-end">
        <Col xs={12} md={4}>
          <Form.Group controlId="filtre-plage">
            <Form.Label className="small mb-1">{t.stats.filterSpot}</Form.Label>
            <Form.Select
              value={filter.spotId}
              disabled={!spots.data}
              onChange={(e) =>
                onChange({
                  ...filter,
                  spotId: e.target.value === "all" ? "all" : Number(e.target.value),
                })
              }
            >
              <option value="all">{t.common.all}</option>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </Form.Select>
          </Form.Group>
        </Col>
        <Col xs={6} md={3}>
          <Form.Group controlId="filtre-du">
            <Form.Label className="small mb-1">{t.stats.filterFrom}</Form.Label>
            <Form.Control
              type="date"
              value={filter.from}
              max={filter.to || undefined}
              isInvalid={invalid}
              onChange={(e) => onChange({ ...filter, from: e.target.value })}
            />
          </Form.Group>
        </Col>
        <Col xs={6} md={3}>
          <Form.Group controlId="filtre-au">
            <Form.Label className="small mb-1">{t.stats.filterTo}</Form.Label>
            <Form.Control
              type="date"
              value={filter.to}
              min={filter.from || undefined}
              isInvalid={invalid}
              aria-describedby={invalid ? "filtre-erreur" : undefined}
              onChange={(e) => onChange({ ...filter, to: e.target.value })}
            />
          </Form.Group>
        </Col>
        <Col xs={12} md={2}>
          <Button
            variant="outline-secondary"
            className="w-100"
            disabled={!active}
            onClick={() => onChange({ spotId: "all", from: "", to: "" })}
          >
            {t.stats.resetFilters}
          </Button>
        </Col>
      </Row>
      {invalid && (
        <p id="filtre-erreur" className="text-danger small mt-2 mb-0" role="alert">
          {t.stats.filtersInvalid}
        </p>
      )}
    </section>
  );
}

/** Précisions libres publiées (affichées comme du texte, jamais comme du HTML). */
function PollutionComments({
  comments,
  loading,
  error,
  onRetry,
}: {
  comments: PollutionComment[] | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const { t } = useI18n();
  return (
    <Card className="shadow-sm h-100">
      <Card.Body>
        <h2 className="h5">{t.stats.commentsTitle}</h2>
        <p className="small text-body-secondary">{t.stats.commentsDesc}</p>
        {error ? (
          <ErrorState message={error} onRetry={onRetry} />
        ) : loading || !comments ? (
          <LoadingState />
        ) : comments.length === 0 ? (
          <p className="mb-0">{t.stats.commentsEmpty}</p>
        ) : (
          <>
            <ul className="list-unstyled mb-0">
              {comments.map((c, i) => (
                <li key={i} className="border-top py-2">
                  <div className="small text-body-secondary">
                    <span>{c.spot}</span> · <time dateTime={c.date}>{formatIsoDay(c.date)}</time>
                  </div>
                  <p className="mb-0 sc-comment">{c.comment}</p>
                </li>
              ))}
            </ul>
            {comments.length >= 50 && (
              <p className="small text-body-secondary mt-2 mb-0">{t.stats.commentsLimit}</p>
            )}
          </>
        )}
      </Card.Body>
    </Card>
  );
}

export default function Stats() {
  const { locale, t, productLabel } = useI18n();
  usePageMeta(t.stats.metaTitle, t.stats.metaDescription);
  const { user } = useAuth();

  const [filter, setFilter] = useState<{ spotId: number | "all"; from: string; to: string }>({
    spotId: "all",
    from: "",
    to: "",
  });
  const [surfer, setSurfer] = useState<number | "all">("all");
  const invalid = Boolean(filter.from && filter.to && filter.from > filter.to);
  // Filtre envoyé à l'API (le dernier filtre valide)
  const [applied, setApplied] = useState<StatsFilter>({});
  function changeFilter(next: typeof filter) {
    setFilter(next);
    setSurfer("all");
    if (!(next.from && next.to && next.from > next.to)) {
      setApplied({
        spotId: next.spotId === "all" ? undefined : next.spotId,
        from: next.from || undefined,
        to: next.to || undefined,
      });
    }
  }
  const deps = [applied.spotId, applied.from, applied.to];

  const sessions = useApi(() => api.sessionsByMonth(applied), deps);
  const bySpot = useApi(() => api.productsBySpot(applied), deps);
  const byUser = useApi(() => api.productsByUser(applied), deps);
  const attendance = useApi(() => api.attendanceBySpot(applied), deps);
  const comments = useApi(() => api.pollutionComments(applied), deps);

  const sessionsData = useMemo<BarData | null>(() => {
    if (!sessions.data) return null;
    const r = sessions.data.records;
    return {
      labels: r.map((m) => formatMonth(m.month, t.months)),
      datasets: [
        {
          label: t.stats.sessionsDatasetLabel,
          data: r.map((m) => m.count),
          backgroundColor: COLORS.blue,
        },
      ],
    };
  }, [sessions.data, t.months, t.stats.sessionsDatasetLabel]);

  const attendanceData = useMemo<BarData | null>(() => {
    if (!attendance.data) return null;
    const r = attendance.data.records;
    return {
      labels: r.map((a) => a.spot),
      datasets: [
        {
          label: t.stats.bathersLabel,
          data: r.map((a) => a.bathers),
          backgroundColor: COLORS.blue,
        },
        {
          label: t.stats.boatsLabel,
          data: r.map((a) => a.fishingBoats + a.pleasureBoats + a.sailBoats),
          backgroundColor: COLORS.orange,
        },
      ],
    };
  }, [attendance.data, t.stats.bathersLabel, t.stats.boatsLabel]);

  const surfers = useMemo(
    () =>
      uniqueBy(
        byUser.data?.records ?? [],
        (r) => r.userId,
        (r) => r.user,
        locale,
      ),
    [byUser.data, locale],
  );

  const spotData = useMemo(() => {
    if (!bySpot.data) return null;
    return productChart(
      bySpot.data.records,
      t.stats.usedDatasetLabel,
      t.stats.detectedDatasetLabel,
      productLabel,
    );
  }, [bySpot.data, t.stats.usedDatasetLabel, t.stats.detectedDatasetLabel, productLabel]);

  const userData = useMemo(() => {
    if (!byUser.data) return null;
    return productChart(
      byUser.data.records.filter((r) => surfer === "all" || r.userId === surfer),
      t.stats.usedDatasetLabel,
      t.stats.detectedDatasetLabel,
      productLabel,
    );
  }, [byUser.data, surfer, t.stats.usedDatasetLabel, t.stats.detectedDatasetLabel, productLabel]);

  return (
    <>
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-3 mb-4">
        <div>
          <h1 className="mb-1">{t.stats.title}</h1>
          <p className="lead mb-0">{t.stats.subtitle}</p>
        </div>
        {user ? (
          <a href={EXPORT_CSV_URL} className="btn btn-outline-primary" download>
            {t.stats.exportCsv}
          </a>
        ) : (
          <p className="small mb-0">
            {t.stats.loginPrefix}
            <Link to="/connexion?retour=%2Fstatistiques">{t.stats.loginLink}</Link>
            {t.stats.loginSuffix}
          </p>
        )}
      </div>

      <StatsFilters filter={filter} onChange={changeFilter} invalid={invalid} />

      <Row className="g-4">
        <Col xs={12} lg={6}>
          <ChartCard
            title={t.stats.sessionsByMonthTitle}
            description={t.stats.sessionsByMonthDesc}
            data={sessionsData}
            loading={sessions.loading}
            error={sessions.error}
            onRetry={sessions.retry}
          />
        </Col>
        <Col xs={12} lg={6}>
          <ChartCard
            title={t.stats.attendanceTitle}
            description={t.stats.attendanceDesc}
            horizontal
            grouped
            categoryLabel={t.stats.filterSpot}
            data={attendanceData}
            loading={attendance.loading}
            error={attendance.error}
            onRetry={attendance.retry}
          />
        </Col>
        <Col xs={12} lg={6}>
          <ChartCard
            title={t.stats.bySpotTitle}
            description={t.stats.bySpotDesc}
            horizontal
            data={spotData}
            loading={bySpot.loading}
            error={bySpot.error}
            onRetry={bySpot.retry}
          />
        </Col>
        <Col xs={12} lg={6}>
          <ChartCard
            title={t.stats.byUserTitle}
            description={t.stats.byUserDesc}
            horizontal
            filter={
              surfers.length > 0 && (
                <FilterSelect
                  id="filtre-surfeur"
                  label={t.stats.userFilterLabel}
                  allLabel={t.common.all}
                  options={surfers}
                  value={surfer}
                  onChange={setSurfer}
                />
              )
            }
            data={userData}
            loading={byUser.loading}
            error={byUser.error}
            onRetry={byUser.retry}
          />
        </Col>
        <Col xs={12}>
          <PollutionComments
            comments={comments.data?.comments ?? null}
            loading={comments.loading}
            error={comments.error}
            onRetry={comments.retry}
          />
        </Col>
      </Row>

      <p className="small text-body-secondary mt-4 mb-0">{t.stats.dataDisclaimer}</p>
    </>
  );
}
