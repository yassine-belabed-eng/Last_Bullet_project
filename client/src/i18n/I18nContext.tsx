import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ar } from "./ar";
import { fr } from "./fr";
import type { Locale } from "./types";
import { I18nContext } from "./useI18n";

const STORAGE_KEY = "sc_lang";

function readInitialLocale(): Locale {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "ar" || saved === "fr") return saved;
  } catch {
    // localStorage indisponible (navigation privée / tests)
  }
  return "fr";
}

export function I18nProvider({
  children,
  initialLocale,
}: {
  children: ReactNode;
  initialLocale?: Locale;
}) {
  const [locale, setLocaleState] = useState<Locale>(() => initialLocale ?? readInitialLocale());
  const dir = locale === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    try {
      window.localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // Ignore les erreurs de stockage
    }
  }, [locale, dir]);

  const setLocale = useCallback((next: Locale) => setLocaleState(next), []);
  const toggleLocale = useCallback(() => setLocaleState((cur) => (cur === "fr" ? "ar" : "fr")), []);

  const value = useMemo(() => {
    const t = locale === "ar" ? ar : fr;
    return {
      locale,
      dir: dir as "ltr" | "rtl",
      setLocale,
      toggleLocale,
      t,
      productLabel: (name: string) => t.products[name] ?? name,
    };
  }, [locale, dir, setLocale, toggleLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
