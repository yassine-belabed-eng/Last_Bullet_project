import { Component } from "react";
import type { ReactNode } from "react";

interface Props {
  /** Affiché si le module 3D ne peut pas être chargé ou affiché. */
  fallback: ReactNode;
  children: ReactNode;
}

/** Isole la scène 3D : une erreur n'affecte jamais le reste de l'application. */
export class MascotErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
