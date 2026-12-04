import { screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { renderWithProviders } from "../test/render";
import AppNavbar from "./AppNavbar";

describe("barre de navigation : vérificateur IA", () => {
  test("français : lien « Vérificateur IA » vers /verificateur", () => {
    renderWithProviders(<AppNavbar />);
    expect(screen.getByRole("link", { name: "Vérificateur IA" })).toHaveAttribute(
      "href",
      "/verificateur",
    );
  });

  test("arabe", () => {
    renderWithProviders(<AppNavbar />, { locale: "ar" });
    expect(screen.getByRole("link", { name: "المدقق الذكي" })).toHaveAttribute(
      "href",
      "/verificateur",
    );
  });
});
