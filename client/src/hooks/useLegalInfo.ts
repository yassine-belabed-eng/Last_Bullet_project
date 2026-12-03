import { api } from "../api/client";
import type { LegalInfo } from "../api/types";
import { useApi } from "./useApi";

/** Informations légales de l'exploitant (configuration du serveur, GET /site-info). */
export function useLegalInfo() {
  const { data, loading } = useApi(api.siteInfo);
  const legal: LegalInfo | null = data?.legal ?? null;
  const missing = legal ? Object.values(legal).some((v) => v === null) : !loading;
  return { legal, loading, missing };
}
