import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Button from "react-bootstrap/Button";
import Col from "react-bootstrap/Col";
import Form from "react-bootstrap/Form";
import Modal from "react-bootstrap/Modal";
import Row from "react-bootstrap/Row";
import Spinner from "react-bootstrap/Spinner";
import Table from "react-bootstrap/Table";
import { Link, useSearchParams } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { ActivityFilters, MyActivitiesPage, MyActivity, Spot } from "../api/types";
import { useAuth } from "../auth/useAuth";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import { useToast } from "../components/useToast";
import { useMascot } from "../components/mascot/useMascot";
import { usePageMeta } from "../hooks/usePageMeta";
import { useI18n } from "../i18n/useI18n";
import { formatDay12, formatRange12, todayIso } from "../utils/dates";
import { errorMessage } from "../utils/messages";
import badgeImg from "../assets/brandak/brandak-art-badge-chl4UMzBx3zw.png";
import emptyPlanningImg from "../assets/brandak/brandak-art-spot-planning-chl4UMzBx3zw.png";

/** Liste paginée des activités de l'utilisateur, avec modification et suppression. */
export default function MyActivities() {
  const { t, productLabel } = useI18n();
  usePageMeta(t.myActivities.metaTitle, t.myActivities.metaDescription);
  const { sessionExpired } = useAuth();
  const { notify } = useToast();
  const mascot = useMascot();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);

  const [data, setData] = useState<MyActivitiesPage | null>(null);
  const [rawError, setRawError] = useState<unknown>(null);
  const [reload, setReload] = useState(0);
  const [toDelete, setToDelete] = useState<MyActivity | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [spotsError, setSpotsError] = useState<unknown>(null);
  const [draftFilters, setDraftFilters] = useState({ from: "", to: "", spotId: "" });
  const [filters, setFilters] = useState({ from: "", to: "", spotId: "" });

  useEffect(() => {
    let active = true;
    api.spots()
      .then(({ spots: available }) => active && setSpots(available))
      .catch((err) => active && setSpotsError(err));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const activeFilters: ActivityFilters = {
      ...(filters.from ? { from: filters.from } : {}),
      ...(filters.to ? { to: filters.to } : {}),
      ...(filters.spotId ? { spotId: Number(filters.spotId) } : {}),
    };
    const hasFilters = Object.keys(activeFilters).length > 0;
    const request = hasFilters
      ? api.myActivities(page, controller.signal, activeFilters)
      : api.myActivities(page, controller.signal);
    request
      .then((d) => {
        setRawError(null);
        setData(d);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) sessionExpired();
        setRawError(err);
      });
    return () => controller.abort();
  }, [page, reload, sessionExpired, filters.from, filters.to, filters.spotId]);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const goTo = (p: number) => {
    setData(null);
    setParams(p > 1 ? { page: String(p) } : {});
  };

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setData(null);
    setFilters({ ...draftFilters });
    setParams({});
  }

  function clearFilters() {
    setDraftFilters({ from: "", to: "", spotId: "" });
    setData(null);
    setFilters({ from: "", to: "", spotId: "" });
    setParams({});
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api.deleteActivity(toDelete.id);
      notify(t.myActivities.deletedToast, "info");
      mascot.publish({ type: "activityDeleted" });
      setToDelete(null);
      // Dernière ligne d'une page qui n'est pas la première : page précédente
      if (data && data.activities.length === 1 && page > 1) goTo(page - 1);
      else setReload((r) => r + 1);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) sessionExpired();
      notify(errorMessage(err, t.errors), "danger");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
        <h1 className="mb-0">{t.myActivities.title}</h1>
        <Link to="/activite" className="btn btn-primary">
          {t.myActivities.newActivity}
        </Link>
      </div>
      <p className="lead mb-4">{t.myActivities.intro}</p>

      <Form onSubmit={applyFilters} className="border rounded-3 p-3 mb-4" aria-label={t.myActivities.filterTitle}>
        <h2 className="h6">{t.myActivities.filterTitle}</h2>
        {spotsError ? <ErrorState message={errorMessage(spotsError, t.errors)} onRetry={() => {
          setSpotsError(null);
          api.spots().then(({ spots: available }) => setSpots(available)).catch(setSpotsError);
        }} /> : null}
        <Row className="g-3">
          <Form.Group as={Col} xs={12} md={4} controlId="filter-spot">
            <Form.Label>{t.myActivities.filterBeach}</Form.Label>
            <Form.Select value={draftFilters.spotId} onChange={(event) => setDraftFilters((f) => ({ ...f, spotId: event.target.value }))}>
              <option value="">{t.common.all}</option>
              {spots.map((spot) => <option value={spot.id} key={spot.id}>{spot.name}</option>)}
            </Form.Select>
          </Form.Group>
          <Form.Group as={Col} xs={12} md={4} controlId="filter-from">
            <Form.Label>{t.myActivities.filterFrom}</Form.Label>
            <Form.Control type="date" max={todayIso()} value={draftFilters.from} onChange={(event) => setDraftFilters((f) => ({ ...f, from: event.target.value }))} />
          </Form.Group>
          <Form.Group as={Col} xs={12} md={4} controlId="filter-to">
            <Form.Label>{t.myActivities.filterTo}</Form.Label>
            <Form.Control type="date" max={todayIso()} value={draftFilters.to} onChange={(event) => setDraftFilters((f) => ({ ...f, to: event.target.value }))} />
          </Form.Group>
        </Row>
        <div className="d-flex gap-2 mt-3">
          <Button type="submit">{t.myActivities.applyFilters}</Button>
          <Button type="button" variant="outline-secondary" onClick={clearFilters}>{t.myActivities.clearFilters}</Button>
        </div>
      </Form>

      {rawError ? (
        <ErrorState
          message={errorMessage(rawError, t.errors)}
          onRetry={() => {
            setRawError(null);
            setReload((r) => r + 1);
          }}
        />
      ) : !data ? (
        <LoadingState />
      ) : data.total === 0 ? (
        <div className="sc-empty-state text-center p-4 p-md-5">
          <img
            src={emptyPlanningImg}
            alt=""
            width={112}
            height={112}
            className="sc-empty-img mb-3"
          />
          <p className="lead mb-2">{t.myActivities.empty}</p>
          <p className="small text-body-secondary mb-3">{t.myActivities.emptyBadgeHint}</p>
          <Link to="/activite" className="btn btn-primary">
            {t.myActivities.emptyCta}
          </Link>
        </div>
      ) : (
        <>
          <aside className="sc-badge-card rounded-3 p-3 mb-4 d-flex align-items-center gap-3">
            <img
              src={badgeImg}
              alt={t.myActivities.badgeAlt}
              width={68}
              height={68}
              className="sc-badge-img"
            />
            <div>
              <h2 className="h6 mb-1">{t.myActivities.badgeTitle}</h2>
              <p className="small text-body-secondary mb-0">
                {t.myActivities.badgeText(data.total)}
              </p>
            </div>
          </aside>
          <div className="table-responsive">
            <Table hover className="align-middle" aria-label={t.myActivities.title}>
              <thead>
                <tr>
                  <th scope="col">{t.myActivities.colDate}</th>
                  <th scope="col">{t.myActivities.colSpot}</th>
                  <th scope="col">{t.myActivities.colAttendance}</th>
                  <th scope="col">{t.myActivities.colPollution}</th>
                  <th scope="col">
                    <span className="visually-hidden">{t.myActivities.colActions}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.activities.map((a) => {
                  const day = formatDay12(a.dateBegin);
                  const boats = a.nbFishingBoat + a.nbPleasureBoat + a.nbSailBoat;
                  return (
                    <tr key={a.id}>
                      <td className="text-nowrap" dir="ltr">
                        {formatRange12(a.dateBegin, a.dateEnd)}
                      </td>
                      <td>{a.spot.name}</td>
                      <td>{t.myActivities.attendance(a.nbBathers, boats)}</td>
                      <td>
                        {a.detectedProducts.length
                          ? a.detectedProducts.map(productLabel).join(", ")
                          : t.myActivities.none}
                      </td>
                      <td className="text-nowrap text-end">
                        <Link
                          to={`/mes-activites/${a.id}`}
                          className="btn btn-outline-primary btn-sm me-2"
                          aria-label={t.myActivities.editLabel(a.spot.name, day)}
                        >
                          {t.myActivities.edit}
                        </Link>
                        <Button
                          variant="outline-danger"
                          size="sm"
                          onClick={() => setToDelete(a)}
                          aria-label={t.myActivities.deleteLabel(a.spot.name, day)}
                        >
                          {t.myActivities.delete}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
          <nav
            aria-label={t.myActivities.pagination}
            className="d-flex flex-wrap align-items-center gap-2"
          >
            <Button variant="outline-secondary" disabled={page <= 1} onClick={() => goTo(page - 1)}>
              {t.myActivities.previous}
            </Button>
            <span aria-live="polite">{t.myActivities.pageInfo(page, pages, data.total)}</span>
            <Button
              variant="outline-secondary"
              disabled={page >= pages}
              onClick={() => goTo(page + 1)}
            >
              {t.myActivities.next}
            </Button>
          </nav>
        </>
      )}

      <Modal
        show={Boolean(toDelete)}
        onHide={() => !deleting && setToDelete(null)}
        centered
        aria-labelledby="titre-suppression-activite"
      >
        <Modal.Header closeButton closeLabel={t.common.cancel}>
          <Modal.Title id="titre-suppression-activite" as="h2" className="h5">
            {t.myActivities.deleteTitle}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {toDelete &&
            t.myActivities.deleteText(toDelete.spot.name, formatDay12(toDelete.dateBegin))}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setToDelete(null)} disabled={deleting}>
            {t.common.cancel}
          </Button>
          <Button variant="danger" onClick={confirmDelete} disabled={deleting}>
            {deleting && (
              <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />
            )}
            {t.myActivities.deleteConfirm}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
}
