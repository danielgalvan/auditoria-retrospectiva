import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import PendingIssueManagerDialog from "./PendingIssueManagerDialog";
import {
  createAuditPendingIssue,
  deleteAuditPendingIssue,
  setAuditPendingIssueResolved,
  updateAuditPendingIssue,
} from "../../../services/audit/pendingIssues/auditPendingIssuesService";

vi.mock("../../../services/audit/pendingIssues/auditPendingIssuesService", () => ({
  createAuditPendingIssue: vi.fn(),
  deleteAuditPendingIssue: vi.fn(),
  setAuditPendingIssueResolved: vi.fn(),
  updateAuditPendingIssue: vi.fn(),
}));

const ITEM = {
  accountNumber: "13470",
  procedureAccountId: "62442",
  type: "Consulta de avaliação",
};
const PENDING = {
  id: "8",
  accountNumber: "13470",
  procedureAccountId: "62442",
  title: "Conferir quantidade",
  text: "Validar a quantidade apresentada.",
  resolved: false,
  createdBy: "t3590",
};
const RESOLVED = { ...PENDING, id: "9", title: "Pendência resolvida", resolved: true };

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

function renderDialog({ issues = [], isFinalized = false, onChanged = vi.fn() } = {}) {
  return {
    onChanged,
    ...render(
      <PendingIssueManagerDialog
        auditNumber="9885"
        item={ITEM}
        issues={issues}
        isFinalized={isFinalized}
        onClose={vi.fn()}
        onChanged={onChanged}
      />,
    ),
  };
}

describe("PendingIssueManagerDialog", () => {
  it("cria uma pendência com título e texto livre para o item atual", async () => {
    const onChanged = vi.fn();
    createAuditPendingIssue.mockResolvedValue({ id: "11" });
    renderDialog({ onChanged });
    fireEvent.click(screen.getByRole("button", { name: /Nova pendência/ }));
    const dialog = screen.getByRole("dialog", { name: "Pendências do item Consulta de avaliação" });
    fireEvent.change(within(dialog).getByLabelText("Título"), {
      target: { value: "Conferir código" },
    });
    fireEvent.change(within(dialog).getByLabelText("Texto livre"), {
      target: { value: "Validar o procedimento." },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Registrar pendência" }));

    await waitFor(() =>
      expect(createAuditPendingIssue).toHaveBeenCalledWith("9885", "13470", ITEM, {
        title: "Conferir código",
        text: "Validar o procedimento.",
      }),
    );
    expect(onChanged).toHaveBeenCalled();
  });

  it("edita, resolve, reabre e exclui apenas pendências não resolvidas", async () => {
    updateAuditPendingIssue.mockResolvedValue({});
    setAuditPendingIssueResolved.mockResolvedValue({});
    deleteAuditPendingIssue.mockResolvedValue(null);
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    renderDialog({ issues: [PENDING, RESOLVED] });

    fireEvent.click(
      within(screen.getByText(PENDING.title).closest("li")).getByRole("button", {
        name: "Editar",
      }),
    );
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Título atualizado" } });
    fireEvent.change(screen.getByLabelText("Texto livre"), {
      target: { value: "Texto atualizado" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
    await waitFor(() =>
      expect(updateAuditPendingIssue).toHaveBeenCalledWith("9885", "8", {
        title: "Título atualizado",
        text: "Texto atualizado",
      }),
    );

    fireEvent.click(
      within(screen.getByText(PENDING.title).closest("li")).getByRole("button", {
        name: "Marcar como resolvida",
      }),
    );
    await waitFor(() =>
      expect(setAuditPendingIssueResolved).toHaveBeenCalledWith("9885", "8", true),
    );

    const resolvedCard = screen.getByText(RESOLVED.title).closest("li");
    expect(within(resolvedCard).queryByRole("button", { name: "Editar" })).not.toBeInTheDocument();
    expect(within(resolvedCard).queryByRole("button", { name: "Excluir" })).not.toBeInTheDocument();
    fireEvent.click(within(resolvedCard).getByRole("button", { name: "Reabrir" }));
    await waitFor(() =>
      expect(setAuditPendingIssueResolved).toHaveBeenCalledWith("9885", "9", false),
    );

    fireEvent.click(
      within(screen.getByText(PENDING.title).closest("li")).getByRole("button", {
        name: "Excluir",
      }),
    );
    await waitFor(() => expect(deleteAuditPendingIssue).toHaveBeenCalledWith("9885", "8"));
  });

  it("mantém os registros visíveis e bloqueia mudanças após a finalização", () => {
    renderDialog({ issues: [PENDING, RESOLVED], isFinalized: true });

    expect(screen.getByText(PENDING.title)).toBeInTheDocument();
    expect(screen.getByText(RESOLVED.title)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Nova pendência/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Editar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Marcar como resolvida" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reabrir" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Excluir" })).not.toBeInTheDocument();
  });

  it("apresenta falhas de salvamento sem fechar o formulário", async () => {
    createAuditPendingIssue.mockRejectedValue(new Error("Erro do servidor"));
    renderDialog();
    fireEvent.click(screen.getByRole("button", { name: /Nova pendência/ }));
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Título" } });
    fireEvent.change(screen.getByLabelText("Texto livre"), { target: { value: "Descrição" } });
    fireEvent.click(screen.getByRole("button", { name: "Registrar pendência" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Erro do servidor");
    expect(screen.getByLabelText("Título")).toBeInTheDocument();
  });
});
