import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import InterchangeReportAuditSection from "./InterchangeReportAuditSection";

afterEach(cleanup);

describe("InterchangeReportAuditSection", () => {
  it("carrega e atualiza as ações de auditoria", () => {
    const onChange = vi.fn();
    render(
      <InterchangeReportAuditSection
        reportDetails={{ DS_ACAO_AUDITORIA: "Conferidos documentos" }}
        onReportDetailChange={onChange}
      />,
    );

    const textarea = screen.getByDisplayValue("Conferidos documentos");
    expect(textarea).toHaveAttribute("placeholder", "Descreva as ações de auditoria realizadas...");
    fireEvent.change(textarea, { target: { value: "Conferidos documentos e valores" } });
    expect(onChange).toHaveBeenCalledWith("DS_ACAO_AUDITORIA", "Conferidos documentos e valores");
  });

  it("trata detalhes ainda não carregados", () => {
    render(<InterchangeReportAuditSection reportDetails={{}} onReportDetailChange={vi.fn()} />);
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    expect(screen.getAllByRole("textbox")[0]).toHaveValue("");
  });
});
