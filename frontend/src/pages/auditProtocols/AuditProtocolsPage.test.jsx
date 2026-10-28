import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import AuditProtocolsPage from "./AuditProtocolsPage";
import { usePopupParentGuard } from "../../hooks/usePopupParentGuard";

vi.mock("../../hooks/usePopupParentGuard", () => ({
  usePopupParentGuard: vi.fn(),
}));

vi.mock("../../components/auditAccount/actions/protocol/AccountProtocolDialog", () => ({
  default: ({ auditNumber, onClose, standalone }) => (
    <div role="dialog" aria-label={`Protocolos ${auditNumber}`} data-standalone={standalone}>
      <button type="button" onClick={onClose}>
        Fechar janela
      </button>
    </div>
  ),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("AuditProtocolsPage", () => {
  it("renderiza protocolos em modo independente e fecha a janela pelo comando de fechar", () => {
    const closeWindow = vi.spyOn(window, "close").mockImplementation(() => {});

    render(
      <MemoryRouter initialEntries={["/audits/9885/protocols"]}>
        <Routes>
          <Route path="/audits/:auditNumber/protocols" element={<AuditProtocolsPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole("dialog", { name: "Protocolos 9885" })).toHaveAttribute(
      "data-standalone",
      "true",
    );
    expect(usePopupParentGuard).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole("button", { name: "Fechar janela" }));
    expect(closeWindow).toHaveBeenCalledOnce();
  });
});
