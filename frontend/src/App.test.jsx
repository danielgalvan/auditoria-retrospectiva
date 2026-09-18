import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import App from "./App";
import { getSession } from "./services/authService";

vi.mock("./services/authService", () => ({
  getSession: vi.fn(),
}));

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.clearAllMocks();
});

describe("App", () => {
  it("não consulta a sessão antes de o usuário informar uma conexão", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<App />}>
            <Route index element={<p>Auditorias</p>} />
          </Route>
          <Route path="/login" element={<p>Login</p>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(getSession).not.toHaveBeenCalled();
    expect(screen.getByText("Login")).toBeInTheDocument();
  });

  it("não tenta restaurar uma sessão apenas porque existe conexão antiga", () => {
    sessionStorage.setItem("connection", "OPS_Projetos");

    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<App />}>
            <Route index element={<p>Auditorias</p>} />
          </Route>
          <Route path="/login" element={<p>Login</p>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(getSession).not.toHaveBeenCalled();
    expect(screen.getByText("Login")).toBeInTheDocument();
  });
});
