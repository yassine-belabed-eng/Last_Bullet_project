import type { ReactNode } from "react";
import CloseButton from "react-bootstrap/CloseButton";

/** Bulle de la mascotte (la pointe vise la figurine). */
export function SpeechBubble({
  children,
  closeLabel,
  onClose,
}: {
  children: ReactNode;
  closeLabel: string;
  onClose: () => void;
}) {
  return (
    <div className="sc-mascot-bubble">
      {children}
      <CloseButton className="sc-mascot-bubble-close" aria-label={closeLabel} onClick={onClose} />
    </div>
  );
}
