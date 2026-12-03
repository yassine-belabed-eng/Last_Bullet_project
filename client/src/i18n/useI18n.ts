import { createContext, useContext } from "react";
import { fr } from "./fr";
import type { Locale, Messages } from "./types";

export interface I18nState {
  locale: Locale;
  dir: "ltr" | "rtl";
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  t: Messages;
  productLabel: (name: string) => string;
}

export const I18nContext = createContext<I18nState>({
  locale: "fr",
  dir: "ltr",
  setLocale: () => {},
  toggleLocale: () => {},
  t: fr,
  productLabel: (name: string) => fr.products[name] ?? name,
});

export function useI18n(): I18nState {
  return useContext(I18nContext);
}
