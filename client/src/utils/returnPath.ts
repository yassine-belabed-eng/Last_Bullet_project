/** Page de retour après connexion : uniquement un chemin interne. */
export function safeReturnPath(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/activite";
}
