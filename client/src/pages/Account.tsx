import Card from "react-bootstrap/Card";
import { useAuth } from "../auth/AuthContext";
import { usePageMeta } from "../hooks/usePageMeta";

export default function Account() {
  usePageMeta("Mon compte", "Informations de votre compte SurfClean.");
  const { user } = useAuth();
  if (!user) return null;

  return (
    <>
      <h1 className="mb-4">Mon compte</h1>
      <Card className="shadow-sm mb-4">
        <Card.Body>
          <Card.Title as="h2" className="h5">
            Mes informations
          </Card.Title>
          <dl className="row mb-0">
            <dt className="col-sm-3">Prénom</dt>
            <dd className="col-sm-9">{user.firstName}</dd>
            <dt className="col-sm-3">Nom</dt>
            <dd className="col-sm-9">{user.lastName}</dd>
            <dt className="col-sm-3">Adresse mail</dt>
            <dd className="col-sm-9 mb-0">{user.email}</dd>
          </dl>
        </Card.Body>
      </Card>
    </>
  );
}
