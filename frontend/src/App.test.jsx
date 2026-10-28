import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import App from "./App";
import { getSession } from "./services/auth/authService";

vi.mock("./services/auth/authService", () => ({
  getSession: vi.fn(),
}));
vi.mock("./contexts/ProfileCatalogAccessContext", () => ({
  ProfileCatalogAccessProvider: ({ children }) => children,
}));
vi.mock("./contexts/InterfaceConfigurationProvider", () => ({
  InterfaceConfigurationProvider: ({ children }) => children,
}));
vi.mock("./contexts/BillingItemBatchJobsContext.jsx", () => ({
  BillingItemBatchJobsProvider: ({ children }) => children,
}));
vi.mock("./components/auditAccount/actions/discounts/bulk/BillingItemBatchNotice", () => ({
  default: () => null,
}));

function renderApp(standalone = false) {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<App standalone={standalone} />}>
          <Route index element={<p>Auditorias</p>} />
        </Route>
        <Route path="/login" element={<p>Login</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  globalThis.applicationState.clear();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("App", () => {
  it("abre e fecha o menu no celular pelo header e Escape", async () => {
    globalThis.applicationState.set("authenticatedSession", "true");
    getSession.mockResolvedValueOnce({ connection: "OPS_Projetos", username: "daniel" });
    vi.stubGlobal("innerWidth", 360);
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    );
    renderApp();
    const menu = await screen.findByRole("button", { name: "Abrir menu" });
    fireEvent.click(menu);
    expect(screen.getByRole("button", { name: "Fechar menu" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Abrir menu" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("desativa autocomplete também nos campos inseridos depois da carga", async () => {
    globalThis.applicationState.set("authenticatedSession", "true");
    getSession.mockResolvedValueOnce({ connection: "OPS_Projetos", username: "daniel" });
    renderApp();
    await screen.findByText("Auditorias");
    const input = document.createElement("input");
    const section = document.createElement("section");
    const textarea = document.createElement("textarea");
    section.append(textarea);
    document.body.append(input, section);
    try {
      await waitFor(() => expect(input.autocomplete).toBe("off"));
      expect(textarea.autocomplete).toBe("off");
    } finally {
      input.remove();
      section.remove();
    }
  });

  it("fecha uma janela independente sem sessão e renderiza somente o conteúdo quando autenticada", async () => {
    vi.stubGlobal("opener", {});
    const close = vi.spyOn(window, "close").mockImplementation(() => {});
    getSession.mockRejectedValueOnce(new Error("Sessão não autenticada"));
    const first = renderApp(true);
    await waitFor(() => expect(getSession).toHaveBeenCalledOnce());
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    first.unmount();
    globalThis.applicationState.set("authenticatedSession", "true");
    getSession.mockResolvedValueOnce({ connection: "OPS_Projetos", username: "daniel" });
    renderApp(true);
    await act(async () => {});
    expect(await screen.findByText("Auditorias")).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveClass("standalone-content");
    expect(screen.queryByRole("button", { name: "Sair" })).not.toBeInTheDocument();
  });
  it("consulta o backend para restaurar a sessão e abre o login quando não há sessão", async () => {
    getSession.mockRejectedValueOnce(new Error("Sessão não autenticada"));
    renderApp();

    expect(await screen.findByText("Login")).toBeInTheDocument();
    expect(getSession).toHaveBeenCalledOnce();
  });

  it("não trata conexão em memória sem sessão autenticada como login válido", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    getSession.mockRejectedValueOnce(new Error("Sessão não autenticada"));

    renderApp();

    expect(await screen.findByText("Login")).toBeInTheDocument();
    expect(getSession).toHaveBeenCalledOnce();
  });

  it("restaura a sessão autenticada, persiste seus dados e exibe a rota protegida", async () => {
    globalThis.applicationState.set("authenticatedSession", "true");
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
    expect(globalThis.applicationState.get("authenticatedSession")).toBe("true");
    expect(globalThis.applicationState.get("connection")).toBe("OPS_Projetos");
    expect(globalThis.applicationState.get("username")).toBe("daniel");
    expect(globalThis.applicationState.get("profileCode")).toBe("10");
  });

  it("limpa uma sessão expirada e redireciona para o login", async () => {
    globalThis.applicationState.set("authenticatedSession", "true");
    globalThis.applicationState.set("connection", "OPS_Projetos");
    globalThis.applicationState.set("username", "daniel");
    globalThis.applicationState.set("profileCode", "10");
    getSession.mockRejectedValueOnce(new Error("Sessão expirada"));

    renderApp();

    expect(await screen.findByText("Login")).toBeInTheDocument();
    expect(getSession).toHaveBeenCalledOnce();
    expect(globalThis.applicationState.get("authenticatedSession")).toBeNull();
    expect(globalThis.applicationState.get("connection")).toBeNull();
    expect(globalThis.applicationState.get("username")).toBeNull();
    expect(globalThis.applicationState.get("profileCode")).toBeNull();
  });
});
