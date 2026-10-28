import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import AuditProtocolItemPage from "./AuditProtocolItemPage";
import { getAuditProtocolItemContextKey } from "../../components/auditAccount/occurrences/auditProtocolItemWindow";
import { usePopupParentGuard } from "../../hooks/usePopupParentGuard";

vi.mock("../../hooks/usePopupParentGuard", () => ({
  usePopupParentGuard: vi.fn(),
}));

vi.mock("../../components/auditAccount/occurrences/AuditProtocolItemDialog", () => ({
  default: ({ item, protocols, onClose, standalone }) => (
    <div role="dialog" aria-label="Detalhe do protocolo" data-standalone={standalone}>
      <span>{item.number}</span>
      <span>{protocols[0].description}</span>
      <button type="button" onClick={onClose}>
        Fechar protocolo
      </button>
    </div>
  ),
}));

function renderPage(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/audits/:auditNumber/protocol-item" element={<AuditProtocolItemPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("AuditProtocolItemPage", () => {
  it("restaura o contexto do item e exibe o mesmo detalhe em janela independente", async () => {
    const contextId = "item-context-1";
    window.sessionStorage.setItem(
      getAuditProtocolItemContextKey(contextId),
      JSON.stringify({
        auditNumber: "9885",
        item: { number: "90537041" },
        protocols: [{ sequence: 8, description: "Protocolo Keytruda" }],
      }),
    );
    const closeWindow = vi.spyOn(window, "close").mockImplementation(() => {});

    renderPage(`/audits/9885/protocol-item?context=${contextId}`);

    expect(await screen.findByRole("dialog", { name: "Detalhe do protocolo" })).toHaveAttribute(
      "data-standalone",
      "true",
    );
    expect(screen.getByText("90537041")).toBeVisible();
    expect(screen.getByText("Protocolo Keytruda")).toBeVisible();
    expect(usePopupParentGuard).toHaveBeenCalled();
    expect(window.sessionStorage.getItem(getAuditProtocolItemContextKey(contextId))).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Fechar protocolo" }));
    expect(closeWindow).toHaveBeenCalledOnce();
  });

  it("recusa contexto de item pertencente a outra análise", async () => {
    const contextId = "foreign-context";
    window.sessionStorage.setItem(
      getAuditProtocolItemContextKey(contextId),
      JSON.stringify({
        auditNumber: "1111",
        item: { number: "90537041" },
        protocols: [{ sequence: 8, description: "Protocolo Keytruda" }],
      }),
    );

    renderPage(`/audits/9885/protocol-item?context=${contextId}`);

    expect(
      await screen.findByText(
        "Não foi possível carregar o protocolo. Abra-o novamente pelos alertas do item.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("mostra uma ação de fechamento quando o link não tem contexto de protocolo", async () => {
    const closeWindow = vi.spyOn(window, "close").mockImplementation(() => {});

    renderPage("/audits/9885/protocol-item");

    expect(
      await screen.findByText(
        "Não foi possível carregar o protocolo. Abra-o novamente pelos alertas do item.",
      ),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(closeWindow).toHaveBeenCalledOnce();
  });
});
