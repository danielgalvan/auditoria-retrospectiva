import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import Sidebar from "./Sidebar";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

describe("Sidebar", () => {
  it("exibe Cadastros no mesmo nível dos itens principais e o ativa na tela de grupos", () => {
    render(
      <MemoryRouter initialEntries={["/cadastros/grupos"]}>
        <Sidebar />
      </MemoryRouter>,
    );

    const catalogsLink = screen.getByRole("link", { name: "Cadastros" });

    expect(catalogsLink).toHaveAttribute("href", "/cadastros/grupos");
    expect(catalogsLink).toHaveAttribute("aria-current", "page");
  });

  it("mantém Cadastros ativo na rota filha da classificação", () => {
    render(
      <MemoryRouter initialEntries={["/cadastros/grupos/10"]}>
        <Sidebar />
      </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: "Cadastros" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
