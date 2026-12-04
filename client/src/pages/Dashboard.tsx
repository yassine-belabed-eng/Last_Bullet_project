import { useEffect } from "react";
import Card from "react-bootstrap/Card";
import Col from "react-bootstrap/Col";
import ProgressBar from "react-bootstrap/ProgressBar";
import Row from "react-bootstrap/Row";
import Table from "react-bootstrap/Table";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import { useMascot } from "../components/mascot/useMascot";
import { useApi } from "../hooks/useApi";
import { usePageMeta } from "../hooks/usePageMeta";
import { useI18n } from "../i18n/useI18n";
import { formatMonth, formatRange12 } from "../utils/dates";

export default function Dashboard() {
  const { t } = useI18n();
  usePageMeta(t.dashboard.metaTitle, t.dashboard.metaDescription);
  const { data, error, retry } = useApi(() => api.dashboard(), []);
  const mascot = useMascot();

  // Jalons réellement obtenus (calculés par le serveur) : chacun est annoncé une fois
  useEffect(() => {
    if (!data) return;
    mascot.announceAchievements(data.achievements.filter((a) => a.unlocked).map((a) => a.key));
  }, [data, mascot]);

  return (
    <>
      <h1 className="mb-2">{t.dashboard.title}</h1>
      <p className="lead mb-4">{t.dashboard.subtitle}</p>
      {error ? (
        <ErrorState message={error} onRetry={retry} />
      ) : !data ? (
        <LoadingState />
      ) : (
        <>
          <Row xs={1} sm={3} className="g-3 mb-4">
            {[
              [t.dashboard.sessions, data.summary.sessions],
              [t.dashboard.beaches, data.summary.beaches],
              [t.dashboard.observations, data.summary.observations],
            ].map(([label, value]) => (
              <Col key={label}>
                <Card className="h-100 shadow-sm">
                  <Card.Body>
                    <Card.Text className="text-body-secondary mb-1">{label}</Card.Text>
                    <p className="display-6 fw-semibold mb-0">{value}</p>
                  </Card.Body>
                </Card>
              </Col>
            ))}
          </Row>

          {data.mostVisited && (
            <Card className="shadow-sm mb-4">
              <Card.Body>
                <Card.Title as="h2" className="h5">{t.dashboard.mostVisited}</Card.Title>
                {data.mostVisited.slug ? (
                  <Link to={`/plages/${data.mostVisited.slug}`}>
                    {data.mostVisited.name} ({data.mostVisited.visits})
                  </Link>
                ) : <span>{data.mostVisited.name} ({data.mostVisited.visits})</span>}
              </Card.Body>
            </Card>
          )}

          {data.summary.sessions === 0 && (
            <Card className="shadow-sm mb-4">
              <Card.Body className="text-center p-4">
                <p>{t.dashboard.empty}</p>
                <Link className="btn btn-primary" to="/activite">{t.dashboard.firstSession}</Link>
              </Card.Body>
            </Card>
          )}

          <Card className="shadow-sm mb-4">
            <Card.Body>
              <Card.Title as="h2" className="h5">{t.dashboard.achievementsTitle}</Card.Title>
              <Card.Text>{t.dashboard.achievementsDescription}</Card.Text>
              <Row xs={1} md={2} className="g-3">
                {data.achievements.map((achievement) => {
                  const item = t.dashboard.items[achievement.key];
                  if (!item) return null;
                  const percent = Math.min(100, Math.round((achievement.progress / achievement.target) * 100));
                  return (
                    <Col key={achievement.key}>
                      <section className="border rounded-3 p-3 h-100" aria-label={item.title}>
                        <h3 className="h6">{item.title}</h3>
                        <p className="small text-body-secondary">{item.description}</p>
                        <ProgressBar
                          now={percent}
                          label={t.dashboard.progress(achievement.progress, achievement.target)}
                          aria-label={item.title}
                          variant={achievement.unlocked ? "success" : "info"}
                        />
                      </section>
                    </Col>
                  );
                })}
              </Row>
            </Card.Body>
          </Card>

          <Row xs={1} lg={2} className="g-4">
            <Col>
              <Card className="h-100 shadow-sm">
                <Card.Body>
                  <Card.Title as="h2" className="h5">{t.dashboard.recent}</Card.Title>
                  {data.recent.length ? (
                    <ul className="list-group list-group-flush">
                      {data.recent.map((activity) => (
                        <li key={activity.id} className="list-group-item px-0">
                          <Link to={`/mes-activites/${activity.id}`}>{activity.spot}</Link>
                          <div className="small text-body-secondary" dir="ltr">
                            {formatRange12(activity.dateBegin, activity.dateEnd)}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mb-0">—</p>}
                </Card.Body>
              </Card>
            </Col>
            <Col>
              <Card className="h-100 shadow-sm">
                <Card.Body>
                  <Card.Title as="h2" className="h5">{t.dashboard.history}</Card.Title>
                  {data.history.length ? (
                    <div className="table-responsive">
                      <Table size="sm" className="mb-0">
                        <tbody>
                          {data.history.map((month) => (
                            <tr key={month.month}>
                              <th scope="row">{formatMonth(month.month, t.months)}</th>
                              <td className="text-end">{month.sessions}</td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    </div>
                  ) : <p className="mb-0">—</p>}
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </>
      )}
    </>
  );
}
