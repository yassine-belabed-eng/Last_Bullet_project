import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import Toast from "react-bootstrap/Toast";
import ToastContainer from "react-bootstrap/ToastContainer";

type Variant = "success" | "danger" | "warning" | "info";

interface ToastItem {
  id: number;
  variant: Variant;
  message: string;
}

interface ToastApi {
  notify: (message: string, variant?: Variant) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const TITLES: Record<Variant, string> = {
  success: "Succès",
  danger: "Erreur",
  warning: "Attention",
  info: "Information",
};

/** Notifications éphémères (en bas à droite, lues par les lecteurs d'écran). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((message: string, variant: Variant = "success") => {
    setToasts((list) => [...list, { id: Date.now() + Math.random(), variant, message }]);
  }, []);

  const close = (id: number) => setToasts((list) => list.filter((t) => t.id !== id));
  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastContainer position="bottom-end" className="p-3 position-fixed" containerPosition="fixed">
        {toasts.map((t) => (
          <Toast
            key={t.id}
            bg={t.variant}
            onClose={() => close(t.id)}
            autohide
            delay={t.variant === "danger" ? 8000 : 5000}
            role={t.variant === "danger" ? "alert" : "status"}
            aria-live={t.variant === "danger" ? "assertive" : "polite"}
          >
            <Toast.Header closeLabel="Fermer">
              <strong className="me-auto">{TITLES[t.variant]}</strong>
            </Toast.Header>
            <Toast.Body className={t.variant === "warning" || t.variant === "info" ? "" : "text-white"}>
              {t.message}
            </Toast.Body>
          </Toast>
        ))}
      </ToastContainer>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast doit être utilisé dans <ToastProvider>");
  return ctx;
}
