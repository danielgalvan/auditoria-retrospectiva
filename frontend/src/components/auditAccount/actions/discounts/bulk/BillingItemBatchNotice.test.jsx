import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import BillingItemBatchNotice from "./BillingItemBatchNotice";

const batchJobs = vi.hoisted(() => ({
  value: {
    jobs: [],
    activeAuditLock: null,
    dismissedIds: [],
    dismissJob: vi.fn(),
  },
}));

vi.mock("../../../../../contexts/useBillingItemBatchJobs", () => ({
  useBillingItemBatchJobs: () => batchJobs.value,
}));

afterEach(() => {
  cleanup();
  batchJobs.value = {
    jobs: [],
    activeAuditLock: null,
    dismissedIds: [],
    dismissJob: vi.fn(),
  };
});

function renderNotice() {
  return render(
    <MemoryRouter>
      <BillingItemBatchNotice />
    </MemoryRouter>,
  );
}

describe("BillingItemBatchNotice", () => {
  it("não renderiza quando não há lote ativo, bloqueio ou resultado visível", () => {
    const { container } = renderNotice();

    expect(container).toBeEmptyDOMElement();
  });

  it("mantém o progresso visível enquanto o lote está em execução", () => {
    batchJobs.value.jobs = [
      {
        operationId: "op-1",
        auditNumber: 3702,
        operation: "gloss",
        status: "running",
        total: 356,
        processed: 224,
        failureCount: 3,
      },
    ];

    renderNotice();

    expect(screen.getByRole("status")).toHaveTextContent(
      "Glosas dos itens em andamento — análise 3702",
    );
    expect(screen.getByRole("status")).toHaveTextContent("224 de 356 itens (63%) · 3 falhas");
    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "224");
    expect(screen.getByRole("link", { name: "Abrir análise" })).toHaveAttribute(
      "href",
      "/audits/3702/audit",
    );
  });

  it("mostra o bloqueio da análise iniciado por outro usuário", () => {
    batchJobs.value.activeAuditLock = {
      operationId: "op-other",
      auditNumber: 3702,
      operation: "release",
      total: 15,
      processed: 0,
    };

    renderNotice();

    expect(screen.getByRole("status")).toHaveTextContent(
      "Liberação dos itens em andamento — análise 3702",
    );
    expect(screen.getByRole("progressbar")).toHaveAttribute("max", "15");
  });

  it("exibe falhas do lote concluído e permite dispensar o aviso", () => {
    const dismissJob = vi.fn();
    batchJobs.value = {
      jobs: [
        {
          operationId: "op-failed",
          auditNumber: 3702,
          operation: "undo_gloss",
          status: "completed",
          total: 2,
          succeededCount: 1,
          failureCount: 1,
          elapsedMs: 1250,
          failureSamples: [{ clientId: "item-2", message: "Motivo inválido" }],
        },
      ],
      activeAuditLock: null,
      dismissedIds: [],
      dismissJob,
    };

    renderNotice();

    expect(screen.getByRole("region")).toHaveTextContent(
      "Reversão das glosas concluída — análise 3702",
    );
    expect(screen.getByRole("region")).toHaveTextContent("1 concluídos · 1 falhas · 1 s");
    fireEvent.click(screen.getByText("Ver detalhes das falhas"));
    expect(screen.getByRole("listitem")).toHaveTextContent("item-2: Motivo inválido");
    fireEvent.click(screen.getByRole("button", { name: "Dispensar aviso do lote concluído" }));
    expect(dismissJob).toHaveBeenCalledWith("op-failed");
  });
});
