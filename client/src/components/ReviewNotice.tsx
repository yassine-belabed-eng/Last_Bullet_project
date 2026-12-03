import Alert from "react-bootstrap/Alert";

/** Avertissement en tête des pages juridiques. */
export default function ReviewNotice() {
  return (
    <Alert variant="warning" className="mb-4">
      <strong>Texte générique, à faire relire.</strong> Cette page a été rédigée comme point de
      départ : elle doit être vérifiée et complétée par une personne compétente (juriste, délégué à
      la protection des données) avant toute mise en ligne publique. Les mentions entre crochets
      sont à compléter.
    </Alert>
  );
}
