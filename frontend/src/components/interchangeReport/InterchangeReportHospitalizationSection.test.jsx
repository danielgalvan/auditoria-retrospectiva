import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import InterchangeReportHospitalizationSection from "./InterchangeReportHospitalizationSection";

afterEach(cleanup);

describe("InterchangeReportHospitalizationSection", () => {
  it("exibe os três campos e encaminha as alterações ao pai", () => {
    const onChange = vi.fn();
    render(
      <InterchangeReportHospitalizationSection
        reportDetails={{
          DS_INDICACAO_CLINICA: "Indicação",
          DS_EVOLUCAO_CLINICA: "Evolução",
          DS_JUSTIFICATIVA: "Justificativa",
        }}
        onReportDetailChange={onChange}
      />,
    );

    fireEvent.change(screen.getByDisplayValue("Indicação"), {
      target: { value: "Indicação atualizada" },
    });
    fireEvent.change(screen.getByDisplayValue("Evolução"), {
      target: { value: "Evolução atualizada" },
    });
    fireEvent.change(screen.getByDisplayValue("Justificativa"), {
      target: { value: "Justificativa atualizada" },
    });

    expect(onChange).toHaveBeenNthCalledWith(1, "DS_INDICACAO_CLINICA", "Indicação atualizada");
    expect(onChange).toHaveBeenNthCalledWith(2, "DS_EVOLUCAO_CLINICA", "Evolução atualizada");
    expect(onChange).toHaveBeenNthCalledWith(3, "DS_JUSTIFICATIVA", "Justificativa atualizada");
  });

  it("inicializa os campos vazios e aplica limite de tamanho", () => {
    render(
      <InterchangeReportHospitalizationSection reportDetails={{}} onReportDetailChange={vi.fn()} />,
    );

    const fields = screen.getAllByRole("textbox");
    expect(fields).toHaveLength(3);
    fields.forEach((field) => expect(field).toHaveAttribute("maxLength", "4000"));
    expect(screen.getAllByText("0 / 4.000 caracteres")).toHaveLength(3);
  });
});
