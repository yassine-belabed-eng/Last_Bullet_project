import { useCallback, useEffect, useState } from "react";
import { useI18n } from "../i18n/useI18n";
import { errorMessage } from "../utils/messages";

interface Result<T> {
  key: string;
  data: T | null;
  error: unknown;
}

/**
 * Charge une ressource de l'API, avec états de chargement et d'erreur.
 * `deps` : valeurs (sérialisables) dont le changement relance le chargement,
 * par exemple les filtres. Les données d'une requête précédente ne sont
 * jamais affichées pour de nouveaux filtres.
 */
export function useApi<T>(load: () => Promise<T>, deps: readonly unknown[] = []) {
  const { t } = useI18n();
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([attempt, ...deps]);
  const [result, setResult] = useState<Result<T>>({ key: "", data: null, error: null });

  useEffect(() => {
    let active = true;
    load()
      .then((data) => active && setResult({ key, data, error: null }))
      .catch((error) => active && setResult({ key, data: null, error }));
    return () => {
      active = false;
    };
    // load dépend des mêmes valeurs que key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  const loading = result.key !== key;
  const data = loading ? null : result.data;
  const error = !loading && result.error ? errorMessage(result.error, t.errors) : null;
  return { data, error, loading, retry };
}
