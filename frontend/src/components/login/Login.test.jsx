import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { getAvailableConnections, login } from "../../services/auth/authService";
import Login from "./Login";

vi.mock("../../services/auth/authService", () => ({
  getAvailableConnections: vi.fn(),
  login: vi.fn(),
}));

afterEach(() => {
  cleanup();
  globalThis.applicationState.clear();
  vi.clearAllMocks();
});

beforeEach(() => {
  getAvailableConnections.mockResolvedValue([{ id: "OPS_Projetos", label: "OPS Projetos" }]);
});

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location-path">{location.pathname}</output>;
}

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={["/login"]}>
      <LocationProbe />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<p>Auditorias</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

function fillCredentials({ username = "t3590", password = "senha" } = {}) {
  fireEvent.change(screen.getByLabelText("Usuário"), { target: { value: username } });
  fireEvent.change(screen.getByLabelText("Senha"), { target: { value: password } });
}

describe("Login", () => {
  it("mostra erro de credenciais inválidas e libera nova tentativa", async () => {
    login.mockRejectedValue(new Error("Usuário ou senha inválidos."));
    renderLogin();
    await waitFor(() => expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled());
    fillCredentials({ password: "incorreta" });

    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Usuário ou senha inválidos.");
    expect(login).toHaveBeenCalledWith(
      expect.objectContaining({
        username: "t3590",
        password: "incorreta",
        connection: "OPS_Projetos",
        computerName: null,
        osUsername: null,
        scope: "WTASY",
        timezone: expect.any(String),
        ipMachine: null,
      }),
    );
    expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled();
    expect(globalThis.applicationState.get("authenticatedSession")).toBeNull();
    expect(screen.getByTestId("location-path")).toHaveTextContent("/login");
  });

  it("salva os dados da sessão e redireciona para a listagem após autenticar", async () => {
    login.mockResolvedValue({
      connection: "OPS_Projetos",
      username: "t3590",
      display_name: "Daniel Galvan",
      database: "TASY",
      tasy_version: "5.0",
      establishment: 12,
      establishment_name: "Unimed Curitiba",
      profile_name: "Adm do Sistema",
      profile_role: "G",
    });
    renderLogin();
    await waitFor(() => expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled());
    fillCredentials();

    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByText("Auditorias")).toBeInTheDocument();
    expect(screen.getByTestId("location-path")).toHaveTextContent("/");
    await waitFor(() => {
      expect(globalThis.applicationState.get("authenticatedSession")).toBe("true");
    });
    expect(globalThis.applicationState.get("connection")).toBe("OPS_Projetos");
    expect(globalThis.applicationState.get("username")).toBe("t3590");
    expect(globalThis.applicationState.get("loggedUser")).toBe("Daniel Galvan");
    expect(globalThis.applicationState.get("database")).toBe("TASY");
    expect(globalThis.applicationState.get("tasyVersion")).toBe("5.0");
    expect(globalThis.applicationState.get("establishment")).toBe("12");
    expect(globalThis.applicationState.get("establishmentName")).toBe("Unimed Curitiba");
    expect(globalThis.applicationState.get("profileName")).toBe("Adm do Sistema");
    expect(globalThis.applicationState.get("profileRole")).toBe("G");
  });

  it("impede envios duplicados enquanto aguarda a autenticação", async () => {
    let resolveLogin;
    login.mockReturnValue(
      new Promise((resolve) => {
        resolveLogin = resolve;
      }),
    );
    renderLogin();
    await waitFor(() => expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled());
    fillCredentials();

    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(screen.getByRole("button", { name: "Entrando..." })).toBeDisabled();
    resolveLogin({
      connection: "OPS_Projetos",
      username: "t3590",
      display_name: "Daniel Galvan",
      database: "TASY",
      tasy_version: "5.0",
      establishment: 12,
      establishment_name: "Unimed Curitiba",
      profile_name: "Adm do Sistema",
    });

    expect(await screen.findByText("Auditorias")).toBeInTheDocument();
  });
});
