import { useState } from "react";
import type { FormEvent } from "react";
import Button from "react-bootstrap/Button";
import Card from "react-bootstrap/Card";
import Col from "react-bootstrap/Col";
import Form from "react-bootstrap/Form";
import Row from "react-bootstrap/Row";
import Table from "react-bootstrap/Table";
import { useAuth } from "../auth/useAuth";
import { api, ApiError } from "../api/client";
import type { AdminComment } from "../api/types";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import { useToast } from "../components/useToast";
import { useApi } from "../hooks/useApi";
import { usePageMeta } from "../hooks/usePageMeta";
import { useI18n } from "../i18n/useI18n";
import { formatRange12 } from "../utils/dates";
import { errorMessage } from "../utils/messages";

function Pager({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (next: number) => void;
}) {
  const { t } = useI18n();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav className="d-flex flex-wrap align-items-center gap-2 mt-3" aria-label={t.admin.users}>
      <Button variant="outline-secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        {t.admin.previous}
      </Button>
      <span aria-live="polite">{t.admin.pageInfo(page, pages, total)}</span>
      <Button variant="outline-secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        {t.admin.next}
      </Button>
    </nav>
  );
}

export default function Admin() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { notify } = useToast();
  usePageMeta(t.admin.metaTitle, t.admin.metaDescription);
  const [refresh, setRefresh] = useState(0);
  const [userPage, setUserPage] = useState(1);
  const [activityPage, setActivityPage] = useState(1);
  const [commentPage, setCommentPage] = useState(1);
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  const overview = useApi(() => api.adminOverview(), [refresh]);
  const users = useApi(() => api.adminUsers(userPage, appliedSearch), [userPage, appliedSearch, refresh]);
  const activities = useApi(() => api.adminActivities(activityPage), [activityPage, refresh]);
  const comments = useApi(() => api.adminComments(commentPage), [commentPage, refresh]);

  async function searchUsers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUserPage(1);
    setAppliedSearch(search.trim());
  }

  async function updateRole(email: string, role: "user" | "admin") {
    setPendingAction(email);
    try {
      await api.setUserRole(email, role);
      notify(t.admin.roleUpdated);
      setRefresh((value) => value + 1);
    } catch (err) {
      notify(err instanceof ApiError && err.code === "LAST_ADMIN" ? t.admin.lastAdmin : errorMessage(err, t.errors), "danger");
    } finally {
      setPendingAction(null);
    }
  }

  async function reviewComment(comment: AdminComment, status: "publie" | "rejete") {
    const key = `${comment.activityId}:${comment.productId}`;
    setPendingAction(key);
    try {
      await api.moderateComment(comment.activityId, comment.productId, status);
      notify(t.admin.commentUpdated);
      setRefresh((value) => value + 1);
    } catch (err) {
      notify(errorMessage(err, t.errors), "danger");
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <>
      <h1 className="mb-4">{t.admin.title}</h1>
      {overview.error ? <ErrorState message={overview.error} onRetry={overview.retry} /> : !overview.data ? <LoadingState /> : (
        <>
          <h2 className="h4 mb-3">{t.admin.overview}</h2>
          <Row xs={2} lg={5} className="g-3 mb-4">
            {[
              [t.admin.users, overview.data.users],
              [t.admin.sessions, overview.data.sessions],
              [t.admin.beaches, overview.data.beaches],
              [t.admin.pending, overview.data.pendingComments],
              [t.admin.dataQuality, overview.data.spotsWithoutSlug],
            ].map(([label, value]) => (
              <Col key={label}>
                <Card className="h-100 shadow-sm"><Card.Body>
                  <Card.Text className="small text-body-secondary">{label}</Card.Text>
                  <p className="h3 mb-0">{value}</p>
                </Card.Body></Card>
              </Col>
            ))}
          </Row>

          <Card className="shadow-sm mb-4">
            <Card.Body>
              <Card.Title as="h2" className="h4">{t.admin.users}</Card.Title>
              <Form onSubmit={searchUsers} className="mb-3">
                <Row className="g-2">
                  <Form.Group as={Col} xs={12} md={8} controlId="admin-user-search">
                    <Form.Label>{t.admin.searchUsers}</Form.Label>
                    <Form.Control value={search} onChange={(event) => setSearch(event.target.value)} maxLength={128} />
                  </Form.Group>
                  <Col xs={12} md={4} className="d-flex align-items-end">
                    <Button type="submit">{t.admin.searchButton}</Button>
                  </Col>
                </Row>
              </Form>
              {users.error ? <ErrorState message={users.error} onRetry={users.retry} /> : !users.data ? <LoadingState /> : users.data.users.length === 0 ? (
                <p>{t.admin.emptyUsers}</p>
              ) : (
                <>
                  <div className="table-responsive">
                    <Table hover className="align-middle">
                      <thead><tr>
                        <th scope="col">{t.admin.contributor}</th>
                        <th scope="col">{t.admin.email}</th>
                        <th scope="col">{t.admin.role}</th>
                        <th scope="col">{t.admin.sessionsCount}</th>
                        <th scope="col"><span className="visually-hidden">{t.admin.role}</span></th>
                      </tr></thead>
                      <tbody>{users.data.users.map((account) => (
                        <tr key={account.email}>
                          <td>{account.firstName} {account.lastName}</td>
                          <td dir="ltr">{account.email}</td>
                          <td>{account.role === "admin" ? t.admin.adminRole : t.admin.userRole}</td>
                          <td>{Number(account.sessions)}</td>
                          <td>
                            <Button
                              size="sm"
                              variant="outline-secondary"
                              disabled={pendingAction === account.email || account.email === user?.email}
                              onClick={() => updateRole(account.email, account.role === "admin" ? "user" : "admin")}
                            >
                              {account.role === "admin" ? t.admin.demote : t.admin.promote}
                            </Button>
                          </td>
                        </tr>
                      ))}</tbody>
                    </Table>
                  </div>
                  <Pager page={users.data.page} pageSize={users.data.pageSize} total={users.data.total} onChange={setUserPage} />
                </>
              )}
            </Card.Body>
          </Card>

          <Card className="shadow-sm mb-4">
            <Card.Body>
              <Card.Title as="h2" className="h4">{t.admin.activities}</Card.Title>
              {activities.error ? <ErrorState message={activities.error} onRetry={activities.retry} /> : !activities.data ? <LoadingState /> : activities.data.activities.length === 0 ? (
                <p>{t.admin.emptyActivities}</p>
              ) : (
                <>
                  <div className="table-responsive">
                    <Table hover className="align-middle">
                      <thead><tr>
                        <th scope="col">{t.myActivities.colDate}</th>
                        <th scope="col">{t.myActivities.colSpot}</th>
                        <th scope="col">{t.admin.contributor}</th>
                        <th scope="col">{t.myActivities.colAttendance}</th>
                      </tr></thead>
                      <tbody>{activities.data.activities.map((activity) => (
                        <tr key={activity.id}>
                          <td dir="ltr">{formatRange12(activity.dateBegin, activity.dateEnd)}</td>
                          <td>{activity.spot}</td>
                          <td>{activity.contributor}</td>
                          <td>{Number(activity.bathers ?? 0)}</td>
                        </tr>
                      ))}</tbody>
                    </Table>
                  </div>
                  <Pager page={activities.data.page} pageSize={activities.data.pageSize} total={activities.data.total} onChange={setActivityPage} />
                </>
              )}
            </Card.Body>
          </Card>

          <Card className="shadow-sm">
            <Card.Body>
              <Card.Title as="h2" className="h4">{t.admin.moderation}</Card.Title>
              {comments.error ? <ErrorState message={comments.error} onRetry={comments.retry} /> : !comments.data ? <LoadingState /> : comments.data.comments.length === 0 ? (
                <p>{t.admin.emptyComments}</p>
              ) : (
                <>
                  {comments.data.comments.map((comment) => {
                    const key = `${comment.activityId}:${comment.productId}`;
                    return (
                      <article className="border rounded-3 p-3 mb-3" key={key}>
                        <h3 className="h6">{comment.pollution} · {comment.spot}</h3>
                        <p>{comment.comment}</p>
                        <div className="d-flex flex-wrap gap-2">
                          <Button size="sm" disabled={pendingAction === key} onClick={() => reviewComment(comment, "publie")}>{t.admin.approve}</Button>
                          <Button size="sm" variant="outline-danger" disabled={pendingAction === key} onClick={() => reviewComment(comment, "rejete")}>{t.admin.reject}</Button>
                        </div>
                      </article>
                    );
                  })}
                  <Pager page={comments.data.page} pageSize={comments.data.pageSize} total={comments.data.total} onChange={setCommentPage} />
                </>
              )}
            </Card.Body>
          </Card>
        </>
      )}
    </>
  );
}
