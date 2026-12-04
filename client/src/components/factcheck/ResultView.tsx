import Badge from "react-bootstrap/Badge";
import Card from "react-bootstrap/Card";
import Col from "react-bootstrap/Col";
import ProgressBar from "react-bootstrap/ProgressBar";
import Row from "react-bootstrap/Row";
import Table from "react-bootstrap/Table";
import type {
  FactCheckEntities,
  FactCheckFindingKind,
  FactCheckResult,
  FactCheckSource,
} from "../../api/types";
import { useI18n } from "../../i18n/useI18n";
import { formatNumber, scoreVariant, verdictVariant } from "./format";

/** Identifiants de sources affichés comme renvois [S1]. */
function SourceRefs({ ids }: { ids: string[] }) {
  if (!ids.length) return null;
  return (
    <span className="ms-1 small">
      {ids.map((id) => (
        <a key={id} href={`#source-${id}`} className="me-1">
          [{id}]
        </a>
      ))}
    </span>
  );
}

function VerdictCard({ result }: { result: FactCheckResult }) {
  const { t } = useI18n();
  const f = t.factCheck;
  const variant = verdictVariant(result.verdict);
  return (
    <Card className={`shadow-sm mb-4 border-${variant} sc-fc-verdict`}>
      <Card.Body>
        <Row className="g-3 align-items-center">
          <Col xs={12} md="auto" className="text-center">
            <div className={`sc-fc-score text-${variant}-emphasis`} aria-hidden="true">
              {result.score.overall}
              <span className="sc-fc-score-max">{f.outOf100}</span>
            </div>
            <div className="small text-body-secondary">{f.overallLabel}</div>
          </Col>
          <Col>
            <h2 className="h4 mb-2" id="fc-result-title" tabIndex={-1}>
              {f.resultTitle} :{" "}
              <Badge bg={variant} text={variant === "warning" ? "dark" : undefined}>
                {f.verdicts[result.verdict]}
              </Badge>
            </h2>
            <p className="visually-hidden">
              {f.overallLabel} {result.score.overall} {f.outOf100}
            </p>
            <p className="mb-2">{f.verdictHelp[result.verdict]}</p>
            <p className="small text-body-secondary mb-2">
              {f.rules[result.verdictRule] ?? result.verdictRule}
            </p>
            <p className="small fw-semibold mb-0 sc-fc-disclaimer">{f.disclaimer}</p>
          </Col>
        </Row>
      </Card.Body>
    </Card>
  );
}

function CriteriaBreakdown({ result }: { result: FactCheckResult }) {
  const { t, locale } = useI18n();
  const f = t.factCheck;
  const rows = result.score.breakdown;
  const formula = rows.map((r) => `${formatNumber(r.weight, locale)} × ${r.score}`).join(" + ");
  return (
    <Card className="shadow-sm mb-4">
      <Card.Body>
        <Card.Title as="h2" className="h5">
          {f.criteriaTitle}
        </Card.Title>
        <div className="table-responsive">
          <Table className="align-middle mb-3 sc-fc-table">
            <thead>
              <tr>
                <th scope="col">{f.criterionCol}</th>
                <th scope="col" className="text-nowrap">
                  {f.weightCol}
                </th>
                <th scope="col">{f.scoreCol}</th>
                <th scope="col" className="text-nowrap">
                  {f.contributionCol}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.criterion}>
                  <th scope="row" className="fw-normal">
                    <span className="fw-semibold">{f.criteria[r.criterion]}</span>
                    <div className="small text-body-secondary">
                      {r.explanation}
                      <SourceRefs ids={r.sourceIds} />
                    </div>
                  </th>
                  <td className="text-nowrap">{Math.round(r.weight * 100)} %</td>
                  <td className="sc-fc-bar-cell">
                    <ProgressBar
                      now={r.score}
                      variant={scoreVariant(r.score)}
                      label={`${r.score}`}
                      aria-label={`${f.criteria[r.criterion]} : ${r.score} / 100`}
                    />
                  </td>
                  <td className="text-nowrap">{formatNumber(r.contribution, locale)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
        <details>
          <summary className="fw-semibold">{f.formulaTitle}</summary>
          <p className="mt-2 mb-1">{f.formulaIntro}</p>
          <p className="font-monospace small sc-fc-formula" dir="ltr">
            {formula} = {formatNumber(result.score.exact, locale)} ≈ {result.score.overall}
          </p>
          <p className="small mb-0">{f.thresholdsText}</p>
        </details>
      </Card.Body>
    </Card>
  );
}

const KIND_ORDER: FactCheckFindingKind[] = ["evidence", "interpretation", "unverified"];
const KIND_ICON: Record<FactCheckFindingKind, string> = {
  evidence: "✓",
  interpretation: "≈",
  unverified: "?",
};

function FindingsList({ result }: { result: FactCheckResult }) {
  const { t } = useI18n();
  const f = t.factCheck;
  return (
    <Card className="shadow-sm mb-4">
      <Card.Body>
        <Card.Title as="h2" className="h5">
          {f.findingsTitle}
        </Card.Title>
        <Row xs={1} lg={3} className="g-3">
          {KIND_ORDER.map((kind) => {
            const items = result.analysis.findings.filter((x) => x.kind === kind);
            return (
              <Col key={kind}>
                <section className={`sc-fc-group sc-fc-group-${kind} h-100`}>
                  <h3 className="h6 mb-1">
                    <span aria-hidden="true" className="sc-fc-icon">
                      {KIND_ICON[kind]}
                    </span>{" "}
                    {f.findingKinds[kind]}
                  </h3>
                  <p className="small text-body-secondary mb-2">{f.findingHelp[kind]}</p>
                  {items.length ? (
                    <ul className="mb-0 ps-3">
                      {items.map((x, i) => (
                        <li key={i}>
                          {x.text}
                          <SourceRefs ids={x.sourceIds} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="small mb-0">{f.noFindings}</p>
                  )}
                </section>
              </Col>
            );
          })}
        </Row>
      </Card.Body>
    </Card>
  );
}

function SourcesList({ sources }: { sources: FactCheckSource[] }) {
  const { t } = useI18n();
  const f = t.factCheck;
  return (
    <Card className="shadow-sm mb-4">
      <Card.Body>
        <Card.Title as="h2" className="h5">
          {f.sourcesTitle}
        </Card.Title>
        <p className="small text-body-secondary">{f.sourcesHelp}</p>
        {sources.length ? (
          <ol className="list-unstyled mb-0">
            {sources.map((s) => (
              <li key={s.id} id={`source-${s.id}`} className="mb-3">
                <span className="badge text-bg-light border me-2">{s.id}</span>
                <a href={s.url} target="_blank" rel="noopener noreferrer nofollow">
                  {s.title}
                </a>{" "}
                <span className="small text-body-secondary">
                  — {s.domain}
                  {s.pageAge ? ` · ${s.pageAge}` : ""}{" "}
                  <span className="visually-hidden">{f.externalLink}</span>
                </span>
                {s.excerpts.map((e, i) => (
                  <blockquote key={i} className="sc-fc-excerpt small mb-0 mt-1">
                    « {e} »
                  </blockquote>
                ))}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mb-0 fw-semibold">{f.noSources}</p>
        )}
      </Card.Body>
    </Card>
  );
}

function EntityList({ entities }: { entities: FactCheckEntities }) {
  const { t } = useI18n();
  const f = t.factCheck;
  return (
    <dl className="row mb-0 small">
      {(["numbers", "dates", "places", "absolutes"] as const).map((key) => (
        <div key={key} className="col-12 col-sm-6 mb-1">
          <dt className="d-inline">{f.entityLabels[key]} : </dt>
          <dd className="d-inline">{entities[key].length ? entities[key].join(" · ") : f.none}</dd>
        </div>
      ))}
    </dl>
  );
}

function ListBlock({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <>
      <h3 className="h6 mt-3">{title}</h3>
      <ul className="mb-0">
        {items.map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ul>
    </>
  );
}

function UncertaintyPanel({ result }: { result: FactCheckResult }) {
  const { t } = useI18n();
  const f = t.factCheck;
  const a = result.analysis;
  return (
    <Card className="shadow-sm mb-4">
      <Card.Body>
        <Card.Title as="h2" className="h5">
          {f.uncertaintyTitle}
        </Card.Title>
        {result.systemLimitations.length > 0 && (
          <ul className="mb-0 fw-semibold">
            {result.systemLimitations.map((code) => (
              <li key={code}>{f.systemLimitations[code]}</li>
            ))}
          </ul>
        )}
        <ListBlock title={f.missingContext} items={a.missingContext} />
        <ListBlock title={f.suspicious} items={a.suspicious} />
        {a.contradictions.length > 0 && (
          <>
            <h3 className="h6 mt-3">{f.contradictions}</h3>
            <ul className="mb-0">
              {a.contradictions.map((c, i) => (
                <li key={i}>
                  {c.text}
                  <SourceRefs ids={c.sourceIds} />
                </li>
              ))}
            </ul>
          </>
        )}
        <ListBlock title={f.limitations} items={a.limitations} />
      </Card.Body>
    </Card>
  );
}

/** Résultat complet d'une analyse. */
export default function ResultView({ result }: { result: FactCheckResult }) {
  const { t } = useI18n();
  const f = t.factCheck;
  return (
    <section aria-labelledby="fc-result-title" className="mt-4">
      <VerdictCard result={result} />

      {(result.analysis.summary || result.analysis.claims.length > 0) && (
        <Card className="shadow-sm mb-4">
          <Card.Body>
            {result.analysis.summary && (
              <>
                <Card.Title as="h2" className="h5">
                  {f.summaryTitle}
                </Card.Title>
                <p>{result.analysis.summary}</p>
              </>
            )}
            <ListBlock title={f.claimsTitle} items={result.analysis.claims} />
          </Card.Body>
        </Card>
      )}

      <CriteriaBreakdown result={result} />
      <FindingsList result={result} />
      <SourcesList sources={result.sources} />
      <UncertaintyPanel result={result} />

      <Card className="shadow-sm mb-4">
        <Card.Body>
          <Card.Title as="h2" className="h6">
            {f.localSignalsTitle}
          </Card.Title>
          <p className="small text-body-secondary">{f.localSignalsHelp}</p>
          <EntityList entities={result.localSignals} />
          <h3 className="h6 mt-3">{f.entitiesTitle}</h3>
          <EntityList entities={result.analysis.entities} />
          <p className="small text-body-secondary mt-3 mb-0">
            {f.modelLabel} : <span dir="ltr">{result.model}</span> ·{" "}
            {result.webSearch ? f.webSearchOn : f.webSearchOff}
          </p>
        </Card.Body>
      </Card>
    </section>
  );
}
