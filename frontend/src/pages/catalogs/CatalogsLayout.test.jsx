import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import CatalogsLayout from "./CatalogsLayout";

afterEach(cleanup);

describe("CatalogsLayout", () => {
  function renderRoute(path) {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/cadastros" element={<CatalogsLayout />}>
            <Route path="grupos" element={<p>Classificações</p>} />
            <Route path="grupos/:classificationSequence" element={<p>Grupos</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
  }

  it("exibe o título e a aba Grupos na tela de classificações", () => {
    renderRoute("/cadastros/grupos");

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Cadastros e Configurações",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Grupos" })).toHaveAttribute("aria-current", "page");
  });

  it("oculta o título e a aba ao abrir uma classificação", () => {
    renderRoute("/cadastros/grupos/10");

    expect(
      screen.queryByRole("heading", { name: "Cadastros e Configurações" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Grupos" })).not.toBeInTheDocument();
    expect(screen.getByText("Grupos")).toBeInTheDocument();
  });
});
