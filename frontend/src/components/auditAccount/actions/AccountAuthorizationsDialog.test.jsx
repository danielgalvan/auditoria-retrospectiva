import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getAuditAuthorizations } from "../../../services/auditAuthorizationsService";
import AccountAuthorizationsDialog from "./AccountAuthorizationsDialog";

vi.mock("../../../services/auditAuthorizationsService", () => ({
  getAuditAuthorizations: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AccountAuthorizationsDialog", () => {
  it("carrega e exibe autorizações com os identificadores da conta e guia", async () => {
    let resolveRequest;
    getAuditAuthorizations.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRequest = resolve;
      }),
    );
    render(
      <AccountAuthorizationsDialog
        auditNumber={9741}
        guideNumber={777}
        accountNumber={13470}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("Consultando autorizações...")).toBeInTheDocument();
    expect(getAuditAuthorizations).toHaveBeenCalledWith(9741, 777, 13470);

    await act(async () => {
      resolveRequest([
        {
          guideNumber: 777,
          requestNumber: 812,
          requestedAt: "2026-09-28T09:05:00",
          authorizedAt: "2026-09-28T09:15:00",
          passwordExpiresAt: "2026-10-28T23:59:00",
          biometrics: "Validada",
          injunctionNumber: "LIM-12",
          attachmentBatch: "ANX-50",
        },
      ]);
    });

    const row = await screen.findByRole("row", { name: /777 812/ });
    expect(within(row).getByText("Validada")).toBeInTheDocument();
    expect(within(row).getByText("LIM-12")).toBeInTheDocument();
    expect(within(row).getByText("ANX-50")).toBeInTheDocument();
  });

  it("informa quando a consulta não encontra autorizações", async () => {
    getAuditAuthorizations.mockResolvedValueOnce([]);
    render(
      <AccountAuthorizationsDialog
        auditNumber={9741}
        guideNumber={777}
        accountNumber={13470}
        onClose={vi.fn()}
      />,
    );

    expect(await screen.findByText("Nenhuma autorização encontrada para esta guia.")).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("exibe a falha retornada pela consulta de autorizações", async () => {
    getAuditAuthorizations.mockRejectedValueOnce(new Error("Falha ao consultar autorizações"));
    render(
      <AccountAuthorizationsDialog
        auditNumber={9741}
        guideNumber={777}
        accountNumber={13470}
        onClose={vi.fn()}
      />,
    );

    expect(await screen.findByText("Falha ao consultar autorizações")).toBeVisible();
  });
});
