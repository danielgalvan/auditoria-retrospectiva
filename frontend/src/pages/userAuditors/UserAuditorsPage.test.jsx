import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import UserAuditorsPage from "./UserAuditorsPage";

const mocks = vi.hoisted(() => ({ useUserAuditorsPage: vi.fn() }));

vi.mock("./useUserAuditorsPage", () => ({
  useUserAuditorsPage: mocks.useUserAuditorsPage,
}));

const callbacks = {
  applyRoleToSelected: vi.fn(),
  clearRoleFromSelected: vi.fn(),
  loadUsers: vi.fn(),
  retryFilterLoad: vi.fn(),
  retryFilterSave: vi.fn(),
  setBulkRole: vi.fn(),
  setFilter: vi.fn(),
  setRoleFilter: vi.fn(),
  toggleUser: vi.fn(),
  toggleVisibleUsers: vi.fn(),
};

function makePage(overrides = {}) {
  return {
    allVisibleSelected: false,
    bulkRole: "",
    busy: false,
    canApplyRole: false,
    error: "",
    feedback: "",
    filter: "",
    filterPreferenceLoadError: "",
    filterPreferenceSaveError: "",
    filterPreferenceSaving: false,
    loading: false,
    roleFilter: "all",
    selectedUsernames: [],
    someVisibleSelected: false,
    users: [],
    usersWithRoleSelected: [],
    visibleUsers: [],
    ...callbacks,
    ...overrides,
  };
}

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  mocks.useUserAuditorsPage.mockReturnValue(
    makePage({
      users: [
        { username: "T1", name: "Ana", role: "M", eligible: true },
        { username: "T2", name: "Conta inativa", role: null, eligible: false },
      ],
      visibleUsers: [
        { username: "T1", name: "Ana", role: "M", eligible: true },
        { username: "T2", name: "Conta inativa", role: null, eligible: false },
      ],
    }),
  );
});

describe("UserAuditorsPage", () => {
  it("apresenta o catálogo e encaminha filtros e ações para o hook", () => {
    render(<UserAuditorsPage />);

    expect(screen.getByRole("heading", { name: "Papéis por usuário" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Médica" })).toBeInTheDocument();
    expect(screen.getByText("Indisponível")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Aplicar papel" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Remover papel" })).toBeDisabled();

    fireEvent.change(screen.getByRole("searchbox", { name: "Filtrar usuários" }), {
      target: { value: "ana" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Filtrar usuários por papel" }), {
      target: { value: "M" },
    });
    fireEvent.change(
      screen.getByRole("combobox", { name: "Papel para os usuários selecionados" }),
      {
        target: { value: "E" },
      },
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Ana (T1)" }));
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Selecionar todos os usuários elegíveis filtrados" }),
    );

    expect(callbacks.setFilter).toHaveBeenCalledWith("ana");
    expect(callbacks.setRoleFilter).toHaveBeenCalledWith("M");
    expect(callbacks.setBulkRole).toHaveBeenCalledWith("E");
    expect(callbacks.toggleUser).toHaveBeenCalledWith("T1");
    expect(callbacks.toggleVisibleUsers).toHaveBeenCalledWith(true);
  });

  it("executa ações habilitadas e exibe confirmações e erros", () => {
    mocks.useUserAuditorsPage.mockReturnValue(
      makePage({
        bulkRole: "G",
        canApplyRole: true,
        error: "Falha na operação",
        feedback: "Papel aplicado",
        selectedUsernames: ["T1"],
        usersWithRoleSelected: [{ username: "T1", role: "M" }],
        visibleUsers: [{ username: "T1", name: "Ana", role: "M", eligible: true }],
      }),
    );
    render(<UserAuditorsPage />);

    expect(screen.getByRole("alert")).toHaveTextContent("Falha na operação");
    expect(screen.getByRole("status")).toHaveTextContent("Papel aplicado");
    fireEvent.click(screen.getByRole("button", { name: "Aplicar papel" }));
    fireEvent.click(screen.getByRole("button", { name: "Remover papel" }));

    expect(callbacks.applyRoleToSelected).toHaveBeenCalledOnce();
    expect(callbacks.clearRoleFromSelected).toHaveBeenCalledOnce();
  });

  it("exibe estado de carregamento e estados vazios distintos", () => {
    mocks.useUserAuditorsPage.mockReturnValue(makePage({ loading: true }));
    const { rerender } = render(<UserAuditorsPage />);
    expect(screen.getByRole("status")).toHaveTextContent("Carregando usuários");

    mocks.useUserAuditorsPage.mockReturnValue(makePage({ users: [], visibleUsers: [] }));
    rerender(<UserAuditorsPage />);
    expect(screen.getByText(/Nenhum usuário elegível/)).toBeInTheDocument();

    mocks.useUserAuditorsPage.mockReturnValue(
      makePage({ users: [{ username: "T1" }], visibleUsers: [] }),
    );
    rerender(<UserAuditorsPage />);
    expect(
      screen.getByText("Nenhum usuário corresponde aos filtros informados."),
    ).toBeInTheDocument();
  });

  it("permite tentar novamente após erro de carregamento", () => {
    mocks.useUserAuditorsPage.mockReturnValue(makePage({ error: "Oracle indisponível" }));
    render(<UserAuditorsPage />);

    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(callbacks.loadUsers).toHaveBeenCalledOnce();
  });
});
