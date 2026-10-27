import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getBillingItemAccessRoutes,
  updateAuditBillingItemAccessRoute,
} from "../../../services/audit/items/billingItemsService";
import ChangeHonorariaAccessRouteDialog from "./ChangeHonorariaAccessRouteDialog";

vi.mock("../../../services/audit/items/billingItemsService", () => ({
  getBillingItemAccessRoutes: vi.fn(),
  updateAuditBillingItemAccessRoute: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const item = {
  id: "43",
  accountNumber: "13407",
  procedureAccountId: "61383",
  accessRouteCode: "U",
};

describe("ChangeHonorariaAccessRouteDialog", () => {
  it("carrega as vias, salva a opção escolhida e devolve a descrição", async () => {
    const onSaved = vi.fn();
    getBillingItemAccessRoutes.mockResolvedValue([
      { code: "U", description: "Única" },
      { code: "M", description: "Múltipla" },
    ]);
    updateAuditBillingItemAccessRoute.mockResolvedValue({ success: true });
    render(
      <ChangeHonorariaAccessRouteDialog
        auditNumber="9881"
        transactionId="2138"
        item={item}
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    );

    const select = await screen.findByLabelText("Via de acesso");
    expect(select).toHaveValue("U");
    expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
    fireEvent.change(select, { target: { value: "M" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(updateAuditBillingItemAccessRoute).toHaveBeenCalledWith("9881", "2138", item, "M"),
    );
    expect(onSaved).toHaveBeenCalledWith({ code: "M", description: "Múltipla" });
  });

  it("apresenta falhas no carregamento e no salvamento", async () => {
    getBillingItemAccessRoutes.mockRejectedValueOnce(new Error("Catálogo indisponível"));
    const { unmount } = render(
      <ChangeHonorariaAccessRouteDialog
        auditNumber="9881"
        transactionId="2138"
        item={item}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Catálogo indisponível");

    unmount();
    getBillingItemAccessRoutes.mockResolvedValue([{ code: "M", description: "Múltipla" }]);
    updateAuditBillingItemAccessRoute.mockRejectedValue(new Error("Falha ao atualizar"));
    render(
      <ChangeHonorariaAccessRouteDialog
        auditNumber="9881"
        transactionId="2138"
        item={item}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    );
    fireEvent.change(await screen.findByLabelText("Via de acesso"), {
      target: { value: "M" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Falha ao atualizar");
  });

  it("informa quando não há vias cadastradas", async () => {
    getBillingItemAccessRoutes.mockResolvedValue([]);
    render(
      <ChangeHonorariaAccessRouteDialog
        auditNumber="9881"
        transactionId="2138"
        item={item}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    );

    expect(await screen.findByText("Nenhuma via de acesso disponível.")).toBeInTheDocument();
  });
});
