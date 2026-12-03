import { useCallback, useEffect, useState } from "react";
import { useI18n } from "../i18n/useI18n";
import { errorMessage } from "../utils/messages";

/** Charge une ressource de l'API, avec états de chargement et d'erreur. */
export function useApi<T>(load: () => Promise<T>) {
  const { t } = useI18n();
  const [data, setData] = useState<T | null>(null);
  const [rawError, setRawError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    load()
      .then((d) => active && setData(d))
      .catch((err) => active && setRawError(err))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
    // load est une fonction stable de l'objet api
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const retry = useCallback(() => {
    setLoading(true);
    setRawError(null);
    setAttempt((a) => a + 1);
  }, []);
  const error = rawError ? errorMessage(rawError, t.errors) : null;
  return { data, error, loading, retry };
}
