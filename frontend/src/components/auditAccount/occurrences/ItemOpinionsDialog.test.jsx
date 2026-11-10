import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ItemOpinionsDialog from "./ItemOpinionsDialog";

const mocks = vi.hoisted(() => ({
  getAuditAccountOpinions: vi.fn(),
  getAuditItemOpinions: vi.fn(),
}));

vi.mock("../../../services/audit/observations/auditItemOpinionsService", () => mocks);

beforeEach(() => {
  mocks.getAuditAccountOpinions.mockResolvedValue({ opinions: [] });
  mocks.getAuditItemOpinions.mockResolvedValue({ opinions: [] });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ItemOpinionsDialog", () => {
  it("loads item opinions using the most specific item reference and shows available details", async () => {
    mocks.getAuditItemOpinions.mockResolvedValue({
      opinions: [
        {
          createdAt: "2026-11-05T12:00:00.000Z",
          group: "Enfermagem",
          auditor: "Ana",
          opinion: "Conferido com o prontuário.",
        },
        { createdAt: null, opinion: "" },
      ],
    });
    render(
      <ItemOpinionsDialog
        auditNumber={3702}
        accountNumber={683}
        item={{
          type: "Material",
          procedureParticipantId: 901,
          procedureAccountId: 88,
          materialAccountId: 19,
        }}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Carregando pareceres");
    await screen.findByText("Conferido com o prontuário.");

    expect(mocks.getAuditItemOpinions).toHaveBeenCalledWith(3702, {
      procedureParticipantId: 901,
    });
    expect(screen.getByRole("dialog", { name: "Pareceres do item" })).toBeVisible();
    expect(screen.getByText("Enfermagem")).toBeVisible();
    expect(screen.getByText("Auditor: Ana")).toBeVisible();
    const opinionWithoutMetadata = screen.getByText("Auditor: —").closest("li");
    expect(opinionWithoutMetadata?.querySelector("header strong")).toHaveTextContent("—");
    expect(screen.getByText("Material")).toBeVisible();
  });

  it("uses account scope and gives a clear empty state", async () => {
    render(
      <ItemOpinionsDialog
        auditNumber={125}
        accountNumber={683}
        item={{ type: "Material" }}
        scope="account"
        onClose={vi.fn()}
      />,
    );

    expect(await screen.findByText("Nenhum parecer registrado para esta conta.")).toBeVisible();
    expect(mocks.getAuditAccountOpinions).toHaveBeenCalledWith(125, 683);
    expect(mocks.getAuditItemOpinions).not.toHaveBeenCalled();
    expect(screen.getByText("Conta 683")).toBeVisible();
    expect(screen.getByRole("button", { name: "Fechar pareceres da conta" })).toBeVisible();
  });

  it("shows service failures and falls back to the item description", async () => {
    mocks.getAuditItemOpinions.mockRejectedValue(new Error("Falha ao consultar pareceres"));
    render(
      <ItemOpinionsDialog
        auditNumber={7}
        item={{ procedureDescription: "Procedimento" }}
        onClose={vi.fn()}
      />,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("Falha ao consultar pareceres");
    expect(screen.getByText("Procedimento")).toBeVisible();
  });

  it("ignores a late response from an item that is no longer selected", async () => {
    let resolveFirst;
    mocks.getAuditItemOpinions
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValueOnce({ opinions: [{ opinion: "Parecer do item atual" }] });

    const { rerender } = render(
      <ItemOpinionsDialog auditNumber={3702} item={{ materialAccountId: 1 }} onClose={vi.fn()} />,
    );
    rerender(
      <ItemOpinionsDialog auditNumber={3702} item={{ materialAccountId: 2 }} onClose={vi.fn()} />,
    );

    expect(await screen.findByText("Parecer do item atual")).toBeVisible();
    resolveFirst({ opinions: [{ opinion: "Parecer antigo" }] });
    await waitFor(() => expect(screen.queryByText("Parecer antigo")).not.toBeInTheDocument());
    expect(mocks.getAuditItemOpinions).toHaveBeenNthCalledWith(1, 3702, {
      materialAccountId: 1,
    });
    expect(mocks.getAuditItemOpinions).toHaveBeenNthCalledWith(2, 3702, {
      materialAccountId: 2,
    });
  });
});
