import { createContext, useContext } from "react";

export type ToastVariant = "success" | "danger" | "warning" | "info";

export interface ToastApi {
  notify: (message: string, variant?: ToastVariant) => void;
}

export const ToastContext = createContext<ToastApi | null>(null);

/** Affiche une notification depuis un composant. */
export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast doit être utilisé dans <ToastProvider>");
  return ctx;
}
