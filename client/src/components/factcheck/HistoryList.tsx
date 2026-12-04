import Badge from "react-bootstrap/Badge";
import Button from "react-bootstrap/Button";
import Card from "react-bootstrap/Card";
import ListGroup from "react-bootstrap/ListGroup";
import type { FactCheckHistoryPage } from "../../api/types";
import { useI18n } from "../../i18n/useI18n";
import ErrorState from "../ErrorState";
import LoadingState from "../LoadingState";
import { verdictVariant } from "./format";

interface Props {
  data: FactCheckHistoryPage | null;
  error: string | null;
  onRetry: () => void;
  onOpen: (id: number) => void;
  onDelete: (id: number) => void;
  onPage: (page: number) => void;
  busyId: number | null;
}

/** Analyses précédentes de l'utilisateur connecté. */
export default function HistoryList({
  data,
  error,
  onRetry,
  onOpen,
  onDelete,
  onPage,
  busyId,
}: Props) {
  const { t, locale } = useI18n();
  const f = t.factCheck;
  const dateFormat = new Intl.DateTimeFormat(locale === "ar" ? "ar-TN" : "fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
  });

  return (
    <Card className="shadow-sm mt-4">
      <Card.Body>
        <Card.Title as="h2" className="h5">
          {f.historyTitle}
        </Card.Title>
        {error ? (
          <ErrorState message={error} onRetry={onRetry} />
        ) : !data ? (
          <LoadingState />
        ) : data.items.length === 0 ? (
          <p className="mb-0">{f.historyEmpty}</p>
        ) : (
          <>
            <ListGroup variant="flush">
              {data.items.map((item) => (
                <ListGroup.Item
                  key={item.id}
                  className="d-flex flex-wrap align-items-center gap-2 px-0"
                >
                  <Badge
                    bg={verdictVariant(item.verdict)}
                    text={item.verdict === "a_verifier" ? "dark" : undefined}
                  >
                    {f.verdicts[item.verdict]} · {item.score}
                  </Badge>
                  <span
                    className="flex-grow-1 text-truncate sc-fc-history-claim"
                    title={item.claim}
                    dir="auto"
                  >
                    {item.claim}
                  </span>
                  <small className="text-body-secondary">
                    {dateFormat.format(new Date(item.createdAt))}
                  </small>
                  <Button size="sm" variant="outline-primary" onClick={() => onOpen(item.id)}>
                    {f.historyOpen}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline-danger"
                    disabled={busyId === item.id}
                    onClick={() => onDelete(item.id)}
                  >
                    {f.historyDelete}
                  </Button>
                </ListGroup.Item>
              ))}
            </ListGroup>
            {data.total > data.pageSize && (
              <div className="d-flex justify-content-between mt-3">
                <Button
                  size="sm"
                  variant="outline-secondary"
                  disabled={data.page <= 1}
                  onClick={() => onPage(data.page - 1)}
                >
                  {f.previous}
                </Button>
                <Button
                  size="sm"
                  variant="outline-secondary"
                  disabled={data.page * data.pageSize >= data.total}
                  onClick={() => onPage(data.page + 1)}
                >
                  {f.next}
                </Button>
              </div>
            )}
          </>
        )}
      </Card.Body>
    </Card>
  );
}
