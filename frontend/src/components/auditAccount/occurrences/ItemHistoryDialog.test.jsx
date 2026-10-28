import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ItemHistoryDialog from "./ItemHistoryDialog";
import { getAuditItemHistory } from "../../../services/audit/observations/auditItemHistoryService";

vi.mock("../../../services/audit/observations/auditItemHistoryService", () => ({
  getAuditItemHistory: vi.fn(),
}));

describe("ItemHistoryDialog", () => {
  beforeEach(() => {
    getAuditItemHistory.mockResolvedValue({ history: [] });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("carrega e mostra eventos vinculados ao identificador do item", async () => {
    getAuditItemHistory.mockResolvedValue({
      history: [
        {
          sequence: "603280",
          historyType: "Liberar glosa",
          updatedAt: "2026-10-28T13:34:11",
          username: "t3590",
          group: "Auditoria clínica",
          observation: "Decisão registrada com justificativa.",
        },
      ],
    });
    const item = {
      procedureAccountId: "62442",
      type: "Facectomia",
    };

    render(<ItemHistoryDialog auditNumber={3702} item={item} onClose={vi.fn()} />);

    expect(await screen.findByText("Liberar glosa")).toBeVisible();
    expect(screen.getByText("Auditoria clínica")).toBeVisible();
    expect(screen.getByText("Usuário: t3590")).toBeVisible();
    expect(screen.getByText("Decisão registrada com justificativa.")).toBeVisible();
    expect(getAuditItemHistory).toHaveBeenCalledWith(3702, {
      procedureAccountId: "62442",
    });
  });

  it("mostra a mensagem vazia quando o item não tem histórico", async () => {
    render(
      <ItemHistoryDialog
        auditNumber={3702}
        item={{ materialAccountId: "71003", type: "Medicamento" }}
        onClose={vi.fn()}
      />,
    );

    expect(await screen.findByText("Nenhum histórico registrado para este item.")).toBeVisible();
    expect(getAuditItemHistory).toHaveBeenCalledWith(3702, {
      materialAccountId: "71003",
    });
  });
});
