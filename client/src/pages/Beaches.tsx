import { useState } from "react";
import type { FormEvent } from "react";
import Button from "react-bootstrap/Button";
import Card from "react-bootstrap/Card";
import Col from "react-bootstrap/Col";
import Form from "react-bootstrap/Form";
import Row from "react-bootstrap/Row";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import { useApi } from "../hooks/useApi";
import { usePageMeta } from "../hooks/usePageMeta";
import { useI18n } from "../i18n/useI18n";

export default function Beaches() {
  const { t } = useI18n();
  usePageMeta(t.beaches.metaTitle, t.beaches.metaDescription);
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const { data, error, retry } = useApi(() => api.spots(appliedSearch), [appliedSearch]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAppliedSearch(search.trim());
  }

  return (
    <>
      <h1 className="mb-2">{t.beaches.title}</h1>
      <p className="lead">{t.beaches.intro}</p>
      <p className="small text-body-secondary">{t.beaches.noLocationData}</p>
      <Form onSubmit={submit} className="mb-4">
        <Row className="g-2">
          <Form.Group as={Col} xs={12} md={8} controlId="beach-search">
            <Form.Label>{t.beaches.search}</Form.Label>
            <Form.Control value={search} onChange={(event) => setSearch(event.target.value)} maxLength={64} />
          </Form.Group>
          <Col xs={12} md={4} className="d-flex align-items-end">
            <Button type="submit">{t.beaches.searchButton}</Button>
          </Col>
        </Row>
      </Form>
      {error ? <ErrorState message={error} onRetry={retry} /> : !data ? <LoadingState /> : data.spots.length === 0 ? (
        <p className="text-body-secondary">{t.beaches.empty}</p>
      ) : (
        <Row xs={1} md={2} lg={3} className="g-3">
          {data.spots.map((spot) => (
            <Col key={spot.id}>
              <Card className="h-100 shadow-sm">
                <Card.Body>
                  <Card.Title as="h2" className="h5">{spot.name}</Card.Title>
                  <Card.Text>{spot.address}</Card.Text>
                  <Card.Text className="text-body-secondary small">
                    {t.beaches.sessions}: {spot.sessions ?? 0}
                  </Card.Text>
                  {spot.slug && <Link className="btn btn-outline-primary" to={`/plages/${spot.slug}`}>{t.beaches.details}</Link>}
                </Card.Body>
              </Card>
            </Col>
          ))}
        </Row>
      )}
    </>
  );
}
