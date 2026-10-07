import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import ErrorPage from "./ErrorPage";

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/previous", "/not-found"]} initialIndex={1}>
      <Routes>
        <Route path="/previous" element={<p>Página anterior</p>} />
        <Route path="/" element={<p>Início</p>} />
        <Route path="/not-found" element={<ErrorPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ErrorPage", () => {
  it("volta para a página anterior", () => {
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "← Voltar à página anterior" }));

    expect(screen.getByText("Página anterior")).toBeVisible();
  });

  it("navega para o início", () => {
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Ir para o início" }));

    expect(screen.getByText("Início")).toBeVisible();
  });
});
