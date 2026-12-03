import { useCallback, useMemo, useState } from "react";
import type { ReactNode } from "react";
import Toast from "react-bootstrap/Toast";
import ToastContainer from "react-bootstrap/ToastContainer";
import { useI18n } from "../i18n/useI18n";
import { ToastContext } from "./useToast";
import type { ToastVariant } from "./useToast";

type Variant = ToastVariant;

interface ToastItem {
  id: number;
  variant: Variant;
  message: string;
}

/** Notifications éphémères (en bas à droite, lues par les lecteurs d'écran). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((message: string, variant: Variant = "success") => {
    setToasts((list) => [...list, { id: Date.now() + Math.random(), variant, message }]);
  }, []);

  const close = (id: number) => setToasts((list) => list.filter((item) => item.id !== id));
  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastContainer
        position="bottom-end"
        className="p-3 position-fixed"
        containerPosition="fixed"
      >
        {toasts.map((item) => (
          <Toast
            key={item.id}
            bg={item.variant}
            onClose={() => close(item.id)}
            autohide
            delay={item.variant === "danger" ? 8000 : 5000}
            role={item.variant === "danger" ? "alert" : "status"}
            aria-live={item.variant === "danger" ? "assertive" : "polite"}
          >
            <Toast.Header closeLabel={t.common.close}>
              <strong className="me-auto">{t.toasts[item.variant]}</strong>
            </Toast.Header>
            <Toast.Body
              className={item.variant === "warning" || item.variant === "info" ? "" : "text-white"}
            >
              {item.message}
            </Toast.Body>
          </Toast>
        ))}
      </ToastContainer>
    </ToastContext.Provider>
  );
}
