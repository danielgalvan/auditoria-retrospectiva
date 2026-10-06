import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { login } from "../../services/authService";
import Login from "./Login";

vi.mock("../../services/authService", () => ({
  login: vi.fn(),
}));

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.clearAllMocks();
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
  fireEvent.change(screen.getByLabelText("Conexão"), {
    target: { value: "OPS_Projetos" },
  });
}

describe("Login", () => {
  it("mostra erro de credenciais inválidas e libera nova tentativa", async () => {
    login.mockRejectedValue(new Error("Usuário ou senha inválidos."));
    renderLogin();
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
    expect(sessionStorage.getItem("authenticatedSession")).toBeNull();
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
    fillCredentials();

    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByText("Auditorias")).toBeInTheDocument();
    expect(screen.getByTestId("location-path")).toHaveTextContent("/");
    await waitFor(() => {
      expect(sessionStorage.getItem("authenticatedSession")).toBe("true");
    });
    expect(sessionStorage.getItem("connection")).toBe("OPS_Projetos");
    expect(sessionStorage.getItem("username")).toBe("t3590");
    expect(sessionStorage.getItem("loggedUser")).toBe("Daniel Galvan");
    expect(sessionStorage.getItem("database")).toBe("TASY");
    expect(sessionStorage.getItem("tasyVersion")).toBe("5.0");
    expect(sessionStorage.getItem("establishment")).toBe("12");
    expect(sessionStorage.getItem("establishmentName")).toBe("Unimed Curitiba");
    expect(sessionStorage.getItem("profileName")).toBe("Adm do Sistema");
    expect(sessionStorage.getItem("profileRole")).toBe("G");
  });

  it("impede envios duplicados enquanto aguarda a autenticação", async () => {
    let resolveLogin;
    login.mockReturnValue(
      new Promise((resolve) => {
        resolveLogin = resolve;
      }),
    );
    renderLogin();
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
