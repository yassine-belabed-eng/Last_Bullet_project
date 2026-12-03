import { useMemo, useState } from "react";
import Col from "react-bootstrap/Col";
import Form from "react-bootstrap/Form";
import Row from "react-bootstrap/Row";
import type { ChartData } from "chart.js";
import { Link } from "react-router-dom";
import { api, EXPORT_CSV_URL } from "../api/client";
import type { ProductCategory } from "../api/types";
import { useAuth } from "../auth/useAuth";
import ChartCard from "../components/ChartCard";
import { COLORS } from "../utils/chartColors";
import { useApi } from "../hooks/useApi";
import { usePageMeta } from "../hooks/usePageMeta";
import { useI18n } from "../i18n/useI18n";
import { formatMonth } from "../utils/dates";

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

export default function Stats() {
  const { locale, t, productLabel } = useI18n();
  usePageMeta(t.stats.metaTitle, t.stats.metaDescription);
  const { user } = useAuth();

  const sessions = useApi(api.sessionsByMonth);
  const bySpot = useApi(api.productsBySpot);
  const byUser = useApi(api.productsByUser);
  const [spot, setSpot] = useState<number | "all">("all");
  const [surfer, setSurfer] = useState<number | "all">("all");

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

  const spots = useMemo(
    () =>
      uniqueBy(
        bySpot.data?.records ?? [],
        (r) => r.spotId,
        (r) => r.spot,
        locale,
      ),
    [bySpot.data, locale],
  );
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
      bySpot.data.records.filter((r) => spot === "all" || r.spotId === spot),
      t.stats.usedDatasetLabel,
      t.stats.detectedDatasetLabel,
      productLabel,
    );
  }, [bySpot.data, spot, t.stats.usedDatasetLabel, t.stats.detectedDatasetLabel, productLabel]);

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

      <Row className="g-4">
        <Col xs={12}>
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
            title={t.stats.bySpotTitle}
            description={t.stats.bySpotDesc}
            horizontal
            filter={
              spots.length > 0 && (
                <FilterSelect
                  id="filtre-spot"
                  label={t.stats.spotFilterLabel}
                  allLabel={t.common.all}
                  options={spots}
                  value={spot}
                  onChange={setSpot}
                />
              )
            }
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
      </Row>

      <p className="small text-body-secondary mt-4 mb-0">{t.stats.dataDisclaimer}</p>
    </>
  );
}
