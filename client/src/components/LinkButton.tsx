import { Link } from "react-router-dom";
import type { LinkProps } from "react-router-dom";

interface Props extends LinkProps {
  variant?: string;
  size?: "sm" | "lg";
}

/** Lien interne présenté comme un bouton Bootstrap. */
export default function LinkButton({ variant = "primary", size, className = "", ...props }: Props) {
  const classes = ["btn", `btn-${variant}`, size && `btn-${size}`, className]
    .filter(Boolean)
    .join(" ");
  return <Link {...props} className={classes} />;
}
