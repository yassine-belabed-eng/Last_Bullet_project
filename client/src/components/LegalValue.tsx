import { useI18n } from "../i18n/useI18n";

/**
 * Valeur légale, ou « non renseigné » si l'exploitant ne l'a pas
 * configurée (aucune valeur n'est inventée).
 */
export default function LegalValue({
  value,
  email = false,
}: {
  value: string | null | undefined;
  email?: boolean;
}) {
  const { t } = useI18n();
  if (!value) return <em className="text-body-secondary">{t.reviewNotice.notProvided}</em>;
  if (email) return <a href={`mailto:${value}`}>{value}</a>;
  return <span>{value}</span>;
}
