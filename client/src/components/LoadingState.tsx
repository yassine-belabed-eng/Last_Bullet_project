import Spinner from "react-bootstrap/Spinner";

/** Indicateur de chargement accessible. */
export default function LoadingState({ label = "Chargement…" }: { label?: string }) {
  return (
    <div className="d-flex align-items-center gap-2 py-4 justify-content-center" role="status">
      <Spinner animation="border" size="sm" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
