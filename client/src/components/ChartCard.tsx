import { useId, useState } from "react";
import type { ReactNode } from "react";
import Button from "react-bootstrap/Button";
import Card from "react-bootstrap/Card";
import Table from "react-bootstrap/Table";
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from "chart.js";
import type { ChartData, ChartOptions, Plugin } from "chart.js";
import { Bar } from "react-chartjs-2";
import { useI18n } from "../i18n/useI18n";
import ErrorState from "./ErrorState";
import LoadingState from "./LoadingState";
import emptyDataImg from "../assets/brandak/brandak-art-spot-data-chl4UMzBx3zw.png";

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip, Legend);

/** Affiche la valeur au bout de chaque barre (l'orange seul n'est pas assez contrasté). */
const valueLabels: Plugin<"bar"> = {
  id: "sc-value-labels",
  afterDatasetsDraw(chart) {
    const { ctx } = chart;
    const horizontal = chart.options.indexAxis === "y";
    ctx.save();
    ctx.fillStyle = "#1f2937";
    ctx.font = "12px system-ui, sans-serif";
    chart.data.datasets.forEach((ds, i) => {
      const meta = chart.getDatasetMeta(i);
      if (meta.hidden) return;
      meta.data.forEach((bar, j) => {
        const value = ds.data[j];
        if (typeof value !== "number" || value === 0) return;
        const { x, y } = bar.getProps(["x", "y"], true);
        if (horizontal) {
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(String(value), x + 4, y);
        } else {
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          ctx.fillText(String(value), x, y - 4);
        }
      });
    });
    ctx.restore();
  },
};

export interface TableColumn {
  label: string;
  /** Index du dataset, ou -1 pour le libellé de la ligne. */
  dataset: number;
}

interface Props {
  title: string;
  description?: string;
  /** Contrôles de filtre affichés au-dessus du graphique. */
  filter?: ReactNode;
  data: ChartData<"bar", (number | null)[], string> | null;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
  horizontal?: boolean;
  emptyMessage?: string;
  /** Séries côte à côte au lieu d'empilées (grandeurs qui ne s'additionnent pas). */
  grouped?: boolean;
  /** En-tête de la première colonne de la vue tableau. */
  categoryLabel?: string;
}

/** Carte contenant un graphique en barres, avec une vue tableau équivalente. */
export default function ChartCard({
  title,
  description,
  filter,
  data,
  loading,
  error,
  onRetry,
  horizontal = false,
  emptyMessage,
  grouped = false,
  categoryLabel,
}: Props) {
  const { t } = useI18n();
  const [showTable, setShowTable] = useState(false);
  const titleId = useId();
  const multi = (data?.datasets.length ?? 0) > 1;
  const stacked = multi && !grouped;
  const empty = !data || data.labels?.length === 0;

  const options: ChartOptions<"bar"> = {
    indexAxis: horizontal ? "y" : "x",
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: horizontal ? { right: 28 } : { top: 20 } },
    plugins: {
      legend: { display: multi, position: "bottom" },
      tooltip: { intersect: false, mode: "index" },
    },
    scales: {
      [horizontal ? "y" : "x"]: { stacked, grid: { display: false } },
      [horizontal ? "x" : "y"]: {
        stacked,
        beginAtZero: true,
        ticks: { precision: 0 },
        grid: { color: "#e5e7eb" },
      },
    },
    datasets: { bar: { borderRadius: 4, maxBarThickness: 36 } },
  };

  const rows = data?.labels?.length ?? 0;
  const barsPerRow = grouped ? (data?.datasets.length ?? 1) : 1;
  const height = horizontal ? Math.max(200, rows * 26 * barsPerRow + 70) : 300;

  return (
    <Card className="sc-chart-card h-100 shadow-sm" as="section" aria-labelledby={titleId}>
      <Card.Body>
        <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-2">
          <div>
            <Card.Title as="h2" className="h5 mb-1" id={titleId}>
              {title}
            </Card.Title>
            {description && (
              <Card.Text className="text-body-secondary small">{description}</Card.Text>
            )}
          </div>
          {!empty && !loading && !error && (
            <Button
              variant="link"
              size="sm"
              className="p-0"
              aria-pressed={showTable}
              onClick={() => setShowTable((s) => !s)}
            >
              {showTable ? t.chart.seeChart : t.chart.seeTable}
            </Button>
          )}
        </div>
        {filter && <div className="mb-3">{filter}</div>}

        {loading && <LoadingState />}
        {error && <ErrorState message={error} onRetry={onRetry} />}
        {!loading && !error && empty && (
          <div className="text-center py-3">
            <img
              src={emptyDataImg}
              alt=""
              width={80}
              height={80}
              loading="lazy"
              className="sc-chart-empty-img mb-2"
            />
            <p className="text-body-secondary mb-0">{emptyMessage ?? t.chart.empty}</p>
          </div>
        )}
        {!loading &&
          !error &&
          !empty &&
          data &&
          (showTable ? (
            <Table size="sm" striped responsive className="mb-0" aria-labelledby={titleId}>
              <thead>
                <tr>
                  <th scope="col">
                    {categoryLabel ?? (horizontal ? t.chart.colProduct : t.chart.colPeriod)}
                  </th>
                  {data.datasets.map((ds) => (
                    <th scope="col" key={ds.label} className="text-end">
                      {ds.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.labels!.map((label, i) => (
                  <tr key={label}>
                    <th scope="row" className="fw-normal">
                      {label}
                    </th>
                    {data.datasets.map((ds) => (
                      <td key={ds.label} className="text-end">
                        {ds.data[i] ?? "–"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <div style={{ height }} className="position-relative">
              <Bar
                data={data}
                options={options}
                plugins={[valueLabels]}
                aria-label={t.chart.ariaLabel(title)}
                role="img"
              />
            </div>
          ))}
      </Card.Body>
    </Card>
  );
}
