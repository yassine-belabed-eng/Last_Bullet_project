import { useEffect, useMemo, useState } from "react";
import Form from "react-bootstrap/Form";
import { api } from "../api/client";
import type { Spot } from "../api/types";
import { slugify } from "../utils/slug";

interface Props {
  value: string;
  onChange: (name: string, spot: Spot | null) => void;
  error?: string;
}

/**
 * Champ « spot » avec suggestions des spots existants. Un nom saisi
 * différemment (« saint malo ») est reconnu comme le spot existant
 * (« Saint-Malo ») grâce à la même normalisation que le serveur.
 */
export default function SpotInput({ value, onChange, error }: Props) {
  const [spots, setSpots] = useState<Spot[]>([]);

  useEffect(() => {
    api
      .spots()
      .then(({ spots }) => setSpots(spots))
      .catch(() => setSpots([])); // suggestions facultatives
  }, []);

  const match = useMemo(() => {
    const slug = slugify(value);
    return slug ? (spots.find((s) => (s.slug || slugify(s.name)) === slug) ?? null) : null;
  }, [value, spots]);

  return (
    <Form.Group className="mb-3" controlId="spotName">
      <Form.Label>Spot</Form.Label>
      <Form.Control
        list="spots-existants"
        value={value}
        maxLength={64}
        autoComplete="off"
        required
        isInvalid={Boolean(error)}
        aria-describedby="spotName-aide"
        onChange={(e) => {
          const name = e.target.value;
          const slug = slugify(name);
          onChange(name, spots.find((s) => (s.slug || slugify(s.name)) === slug) ?? null);
        }}
      />
      <datalist id="spots-existants">
        {spots.map((s) => (
          <option key={s.id} value={s.name} />
        ))}
      </datalist>
      <Form.Control.Feedback type="invalid">{error}</Form.Control.Feedback>
      <Form.Text id="spotName-aide">
        {match && match.name !== value.trim()
          ? `Spot existant reconnu : « ${match.name} ».`
          : "Choisissez un spot existant ou saisissez-en un nouveau."}
      </Form.Text>
    </Form.Group>
  );
}
