import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import AppNavbar from "../components/AppNavbar";
import Footer from "../components/Footer";
import ActivityForm from "../components/ActivityForm";
import Home from "../pages/Home";
import LegalNotice from "../pages/LegalNotice";
import { renderWithProviders } from "../test/render";

vi.mock("../api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/client")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      products: vi.fn().mockResolvedValue({
        products: [
          { id: 1, name: "Crème solaire", category: "utilise" },
          { id: 6, name: "Cigarette", category: "detecte" },
        ],
      }),
      spots: vi.fn().mockResolvedValue({
        spots: [{ id: 1, name: "La Marsa", address: "Plage de La Marsa, Tunis", slug: "la-marsa" }],
      }),
    },
  };
});

describe("bilingue français / arabe RTL et identité Last_Bullet", () => {
  test("bascule entre français (LTR) et arabe (RTL) dans la barre de navigation", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <AppNavbar />
        <Home />
        <Footer />
      </>,
    );

    expect(document.documentElement.lang).toBe("fr");
    expect(document.documentElement.dir).toBe("ltr");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Surfez, observez, protégez le littoral tunisien",
    );
    expect(screen.getByRole("heading", { name: /Last_Bullet/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Code source" })).toHaveAttribute(
      "href",
      "https://github.com/yassine-belabed-eng/Last_Bullet_project",
    );

    await user.click(screen.getByRole("button", { name: "Changer de langue" }));

    expect(document.documentElement.lang).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "اركب الأمواج، راقب، واحمِ الساحل التونسي",
    );
    expect(screen.getByRole("link", { name: "الشيفرة المصدرية" })).toHaveAttribute(
      "href",
      "https://github.com/yassine-belabed-eng/Last_Bullet_project",
    );

    await user.click(screen.getByRole("button", { name: "تغيير اللغة" }));
    expect(document.documentElement.lang).toBe("fr");
    expect(document.documentElement.dir).toBe("ltr");
  });

  test("formulaire en arabe affiche les libellés traduits mais envoie les clés canoniques de la base", async () => {
    const submit = vi.fn().mockResolvedValue({ ok: "ok", activityId: 1 });
    const user = userEvent.setup();
    renderWithProviders(<ActivityForm submit={submit} />, { locale: "ar" });

    await screen.findByLabelText("واقي الشمس");
    fireEvent.change(screen.getByLabelText("التاريخ"), { target: { value: "2023-06-01" } });
    fireEvent.change(screen.getByLabelText("البداية"), { target: { value: "10:00" } });
    fireEvent.change(screen.getByLabelText("النهاية"), { target: { value: "12:00" } });
    await user.type(screen.getByLabelText("الموقع (الشاطئ)"), "La Marsa");
    await user.click(screen.getByLabelText("واقي الشمس"));
    await user.click(screen.getByLabelText("أعقاب السجائر"));
    await user.click(screen.getByRole("button", { name: "تسجيل الحصة" }));

    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({
        spotName: "La Marsa",
        spotAdress: "Plage de La Marsa, Tunis",
        products: ["Crème solaire"],
        detectedProducts: ["Cigarette"],
      }),
    );
  });

  test("mentions légales pointent vers le dépôt GitHub Last_Bullet", () => {
    renderWithProviders(<LegalNotice />);
    expect(screen.getByRole("link", { name: "GitHub" })).toHaveAttribute(
      "href",
      "https://github.com/yassine-belabed-eng/Last_Bullet_project",
    );
  });
});
