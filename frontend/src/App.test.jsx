import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import App from "./App";
import { getSession } from "./services/authService";

vi.mock("./services/authService", () => ({
  getSession: vi.fn(),
}));
vi.mock("./contexts/ProfileCatalogAccessContext", () => ({
  ProfileCatalogAccessProvider: ({ children }) => children,
}));

function renderApp() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<App />}>
          <Route index element={<p>Auditorias</p>} />
        </Route>
        <Route path="/login" element={<p>Login</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.clearAllMocks();
});

describe("App", () => {
  it("não consulta a sessão antes de o usuário informar uma conexão", () => {
    renderApp();

    expect(getSession).not.toHaveBeenCalled();
    expect(screen.getByText("Login")).toBeInTheDocument();
  });

  it("não tenta restaurar uma sessão apenas porque existe conexão antiga", () => {
    sessionStorage.setItem("connection", "OPS_Projetos");

    renderApp();

    expect(getSession).not.toHaveBeenCalled();
    expect(screen.getByText("Login")).toBeInTheDocument();
  });

  it("restaura a sessão autenticada, persiste seus dados e exibe a rota protegida", async () => {
    sessionStorage.setItem("authenticatedSession", "true");
    getSession.mockResolvedValueOnce({
      connection: "OPS_Projetos",
      username: "daniel",
      display_name: "Daniel Galvan",
      database: "Tasy",
      tasy_version: "HTML5",
      establishment: 1,
      establishment_name: "Unimed Curitiba",
      profile_name: "Gestão",
      profile_code: 10,
    });

    renderApp();

    expect(await screen.findByText("Auditorias")).toBeInTheDocument();
    expect(screen.getByText("Auditorias").closest("main")).toHaveClass("audit-list-page-content");
    expect(screen.getByText("Auditorias").closest(".main")).toHaveClass("audit-list-layout");
    expect(getSession).toHaveBeenCalledOnce();
    expect(sessionStorage.getItem("authenticatedSession")).toBe("true");
    expect(sessionStorage.getItem("connection")).toBe("OPS_Projetos");
    expect(sessionStorage.getItem("username")).toBe("daniel");
    expect(sessionStorage.getItem("profileCode")).toBe("10");
  });

  it("limpa uma sessão expirada e redireciona para o login", async () => {
    sessionStorage.setItem("authenticatedSession", "true");
    sessionStorage.setItem("connection", "OPS_Projetos");
    sessionStorage.setItem("username", "daniel");
    sessionStorage.setItem("profileCode", "10");
    getSession.mockRejectedValueOnce(new Error("Sessão expirada"));

    renderApp();

    expect(await screen.findByText("Login")).toBeInTheDocument();
    expect(getSession).toHaveBeenCalledOnce();
    expect(sessionStorage.getItem("authenticatedSession")).toBeNull();
    expect(sessionStorage.getItem("connection")).toBeNull();
    expect(sessionStorage.getItem("username")).toBeNull();
    expect(sessionStorage.getItem("profileCode")).toBeNull();
  });
});
