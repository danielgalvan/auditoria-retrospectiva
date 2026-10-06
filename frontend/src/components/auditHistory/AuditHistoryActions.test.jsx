import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AuditHistoryActions from "./AuditHistoryActions";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("AuditHistoryActions", () => {
  it("encaminha navegação e exportações e permite imprimir", () => {
    const onBack = vi.fn();
    const onDownloadPdf = vi.fn();
    const onDownloadExcel = vi.fn();
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    render(
      <AuditHistoryActions
        isReadOnly={false}
        onBack={onBack}
        onDownloadPdf={onDownloadPdf}
        onDownloadExcel={onDownloadExcel}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Voltar/ }));
    fireEvent.click(screen.getByRole("button", { name: "Imprimir" }));
    fireEvent.click(screen.getByRole("button", { name: "Exportar PDF" }));
    fireEvent.click(screen.getByRole("button", { name: "Exportar Excel" }));

    expect(onBack).toHaveBeenCalledOnce();
    expect(onDownloadPdf).toHaveBeenCalledOnce();
    expect(onDownloadExcel).toHaveBeenCalledOnce();
    expect(print).toHaveBeenCalledOnce();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("exibe a mensagem da auditoria somente no modo de consulta", () => {
    const { rerender } = render(<AuditHistoryActions isReadOnly />);
    expect(screen.getByRole("status")).toHaveTextContent("não pode ser editada");

    rerender(<AuditHistoryActions isReadOnly={false} />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
