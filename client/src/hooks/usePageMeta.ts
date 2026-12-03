import { useEffect } from "react";
import { useI18n } from "../i18n/useI18n";

function setMeta(selector: string, attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

/** Titre, description et balises Open Graph de la page courante. */
export function usePageMeta(title: string, description: string) {
  const { t } = useI18n();

  useEffect(() => {
    const fullTitle = title === t.siteName ? title : `${title} · ${t.siteName}`;
    document.title = fullTitle;
    setMeta('meta[name="description"]', "name", "description", description);
    setMeta('meta[property="og:site_name"]', "property", "og:site_name", t.siteName);
    setMeta('meta[property="og:title"]', "property", "og:title", fullTitle);
    setMeta('meta[property="og:description"]', "property", "og:description", description);
  }, [title, description, t.siteName]);
}
