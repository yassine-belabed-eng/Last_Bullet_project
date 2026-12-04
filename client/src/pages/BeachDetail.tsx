import Card from "react-bootstrap/Card";
import Col from "react-bootstrap/Col";
import Row from "react-bootstrap/Row";
import Table from "react-bootstrap/Table";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/client";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import { useApi } from "../hooks/useApi";
import { usePageMeta } from "../hooks/usePageMeta";
import { useI18n } from "../i18n/useI18n";
import { formatDay12, formatMonth } from "../utils/dates";

export default function BeachDetail() {
  const { slug = "" } = useParams();
  const { t, productLabel } = useI18n();
  const { data, error, retry } = useApi(() => api.spot(slug), [slug]);
  usePageMeta(data?.spot.name ?? t.beaches.metaTitle, t.beaches.metaDescription);

  return (
    <>
      <p className="mb-3"><Link to="/plages">{t.beaches.backToList}</Link></p>
      {error ? <ErrorState message={error} onRetry={retry} /> : !data ? <LoadingState /> : (
        <>
          <h1 className="mb-2">{data.spot.name}</h1>
          <p className="lead">{data.spot.address}</p>
          <Row xs={2} lg={4} className="g-3 mb-4">
            {[
              [t.beaches.sessions, data.summary.sessions],
              [t.beaches.contributors, data.summary.contributors],
              [t.beaches.bathers, data.summary.bathers],
              [t.beaches.boats, data.summary.fishingBoats + data.summary.pleasureBoats + data.summary.sailBoats],
            ].map(([label, value]) => (
              <Col key={label}>
                <Card className="h-100 shadow-sm"><Card.Body>
                  <Card.Text className="text-body-secondary">{label}</Card.Text>
                  <p className="h3 mb-0">{value}</p>
                </Card.Body></Card>
              </Col>
            ))}
          </Row>
          {data.summary.lastActivity && (
            <p className="small text-body-secondary" dir="ltr">
              {t.beaches.lastActivity}: {formatDay12(data.summary.lastActivity)}
            </p>
          )}
          <Row xs={1} lg={2} className="g-4">
            <Col>
              <Card className="h-100 shadow-sm"><Card.Body>
                <Card.Title as="h2" className="h5">{t.beaches.observations}</Card.Title>
                {data.pollution.length ? (
                  <Table size="sm">
                    <tbody>{data.pollution.map((item) => (
                      <tr key={item.name}>
                        <th scope="row">{productLabel(item.name)}</th>
                        <td className="text-end">{item.observations}</td>
                      </tr>
                    ))}</tbody>
                  </Table>
                ) : <p>{t.beaches.noObservations}</p>}
              </Card.Body></Card>
            </Col>
            <Col>
              <Card className="h-100 shadow-sm"><Card.Body>
                <Card.Title as="h2" className="h5">{t.beaches.trend}</Card.Title>
                {data.history.length ? (
                  <Table size="sm">
                    <tbody>{data.history.map((item) => (
                      <tr key={item.month}>
                        <th scope="row">{formatMonth(item.month, t.months)}</th>
                        <td className="text-end">{item.sessions}</td>
                      </tr>
                    ))}</tbody>
                  </Table>
                ) : <p>—</p>}
              </Card.Body></Card>
            </Col>
          </Row>
        </>
      )}
    </>
  );
}
