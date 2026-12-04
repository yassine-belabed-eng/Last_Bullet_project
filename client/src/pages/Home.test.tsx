import { screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { renderWithProviders } from "../test/render";
import Home from "./Home";

describe("Accueil : carte Bug dans la Matrice", () => {
  test("français : titre, texte et lien direct vers le jeu", () => {
    renderWithProviders(<Home />);
    expect(screen.getByRole("heading", { name: "Bug dans la Matrice" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "Découvrez les anomalies, relevez les défis et testez votre esprit d'analyse.",
      ),
    ).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Jouer maintenant" });
    expect(link).toHaveAttribute("href", "/bug-matrice/");
    expect(link).not.toHaveAttribute("data-discover"); // pas un lien React Router
  });

  test("arabe", () => {
    renderWithProviders(<Home />, { locale: "ar" });
    expect(screen.getByRole("heading", { name: "الخلل في المصفوفة" })).toBeInTheDocument();
    expect(
      screen.getByText("اكتشف الأخطاء المخفية، واجه التحديات واختبر قدرتك على التحليل."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ابدأ اللعب" })).toHaveAttribute(
      "href",
      "/bug-matrice/",
    );
  });
});
