import { useCallback, useEffect, useState } from "react";
import Alert from "react-bootstrap/Alert";
import Card from "react-bootstrap/Card";
import { Link } from "react-router-dom";
import { ApiError, api } from "../api/client";
import type { FactCheckResult } from "../api/types";
import { useAuth } from "../auth/useAuth";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import ClaimForm from "../components/factcheck/ClaimForm";
import HistoryList from "../components/factcheck/HistoryList";
import ResultView from "../components/factcheck/ResultView";
import { useToast } from "../components/useToast";
import { useApi } from "../hooks/useApi";
import { usePageMeta } from "../hooks/usePageMeta";
import { useI18n } from "../i18n/useI18n";
import { errorMessage } from "../utils/messages";

const RETURN = "/verificateur";

/** Vérificateur IA « Info ou intox ? ». Page publique, analyse réservée aux connectés. */
export default function FactCheck() {
  const { t, locale } = useI18n();
  const f = t.factCheck;
  usePageMeta(f.metaTitle, f.metaDescription);
  const { user, sessionExpired } = useAuth();
  const { notify } = useToast();

  const status = useApi(() => api.factCheckStatus(), []);
  const [claim, setClaim] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FactCheckResult | null>(null);

  const [page, setPage] = useState(1);
  const [historyKey, setHistoryKey] = useState(0);
  const [busyId, setBusyId] = useState<number | null>(null);
  const history = useApi(
    () => (user ? api.factCheckHistory(page) : Promise.resolve(null)),
    [user?.email ?? null, page, historyKey],
  );

  // Le titre du résultat reçoit le focus (lecteurs d'écran, défilement)
  useEffect(() => {
    if (result) document.getElementById("fc-result-title")?.focus();
  }, [result]);

  const describe = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.code && err.code in f.errors) {
        return f.errors[err.code as keyof typeof f.errors];
      }
      return errorMessage(err, t.errors);
    },
    [f, t.errors],
  );

  async function analyze() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.analyzeClaim(claim.trim(), locale);
      setResult(res);
      setPage(1);
      setHistoryKey((k) => k + 1);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) sessionExpired();
      setError(describe(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function open(id: number) {
    setError(null);
    try {
      const res = await api.factCheck(id);
      setResult(res);
      setClaim(res.claim);
    } catch (err) {
      setError(describe(err));
    }
  }

  async function remove(id: number) {
    setBusyId(id);
    try {
      await api.deleteFactCheck(id);
      if (result?.id === id) setResult(null);
      notify(f.historyDeleted, "info");
      setHistoryKey((k) => k + 1);
    } catch (err) {
      setError(describe(err));
    } finally {
      setBusyId(null);
    }
  }

  const s = status.data;
  const disabled = !user || !s?.enabled;

  return (
    <>
      <h1 className="mb-2">{f.title}</h1>
      <p className="lead mb-4">{f.subtitle}</p>

      <Card className="shadow-sm">
        <Card.Body>
          {status.error ? (
            <ErrorState message={status.error} onRetry={status.retry} />
          ) : !s ? (
            <LoadingState />
          ) : (
            <>
              {!s.enabled && <Alert variant="warning">{f.disabled}</Alert>}
              {s.enabled && !user && (
                <Alert variant="info" className="d-flex flex-wrap align-items-center gap-2">
                  <span>{f.loginRequired}</span>
                  <Link
                    className="btn btn-primary btn-sm"
                    to={`/connexion?retour=${encodeURIComponent(RETURN)}`}
                  >
                    {f.loginLink}
                  </Link>
                </Alert>
              )}
              <ClaimForm
                value={claim}
                onChange={setClaim}
                onSubmit={analyze}
                submitting={submitting}
                disabled={disabled}
                min={s.claimMin}
                max={s.claimMax}
              />
              {s.enabled && (
                <p className="small text-body-secondary mt-3 mb-0">
                  {s.webSearch ? f.webSearchOn : f.webSearchOff}. {f.privacyNotice}
                </p>
              )}
            </>
          )}
        </Card.Body>
      </Card>

      {error && (
        <Alert variant="danger" className="mt-4" role="alert">
          {error}
        </Alert>
      )}

      {result && <ResultView result={result} />}

      {user && (
        <HistoryList
          data={history.data}
          error={history.error}
          onRetry={history.retry}
          onOpen={open}
          onDelete={remove}
          onPage={setPage}
          busyId={busyId}
        />
      )}
    </>
  );
}
