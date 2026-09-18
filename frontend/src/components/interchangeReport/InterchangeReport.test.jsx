import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import InterchangeReport from "./InterchangeReport";

vi.mock("../../services/interchangeReportAccountDataService", () => ({
  getInterchangeReportAccountData: vi.fn(),
}));
vi.mock("../../services/interchangeProcedureOriginsService", () => ({
  getInterchangeProcedureOrigins: vi.fn().mockResolvedValue([]),
}));
vi.mock("../../services/interchangeProceduresService", () => ({
  searchInterchangeProcedures: vi.fn(),
}));
vi.mock("../../services/interchangeReportDoctorsService", () => ({
  getInterchangeReportDoctors: vi.fn().mockResolvedValue([]),
}));
vi.mock("../../services/interchangeReportInterfaceService", () => ({
  deleteInterchangeReport: vi.fn(),
  downloadInterchangeReportPdf: vi.fn(),
  getSavedInterchangeReport: vi.fn(),
  saveInterchangeReport: vi.fn(),
}));

import { getSavedInterchangeReport } from "../../services/interchangeReportInterfaceService";

describe("InterchangeReport", () => {
  it("recarrega os detalhes persistidos dos itens 4 a 8", async () => {
    getSavedInterchangeReport.mockResolvedValue({
      saved: true,
      data: {
        partialAccount: false,
        periodStart: "",
        periodEnd: "",
        patientName: "Maria da Silva",
        requirementNumber: "114",
        beneficiaryCode: "1586532",
        admissionAt: "",
        dischargeAt: "",
        patientAge: "35 anos",
        procedures: [],
        details: {
          IE_PROCED_PRINC_AUT: "no",
          DS_PROCED_PRINC_AUT: "Procedimento não autorizado previamente.",
          IE_ANTIBIOTICO: "yes",
          DS_ANTIBIOTICO: "Amoxicilina",
          DS_ANTIBIOTICO_POSOLOGIA: "500 mg a cada 8 horas",
          DS_ACAO_AUDITORIA: "Documentação revisada.",
        },
      },
    });

    render(
      <MemoryRouter initialEntries={["/audits/9748/interchange-report?nr_seq_conta=12569"]}>
        <Routes>
          <Route path="/audits/:auditNumber/interchange-report" element={<InterchangeReport />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByDisplayValue("Procedimento não autorizado previamente."),
      ).toBeInTheDocument();
    });

    expect(screen.getByDisplayValue("Amoxicilina")).toBeEnabled();
    expect(screen.getByDisplayValue("500 mg a cada 8 horas")).toBeEnabled();
    expect(screen.getByDisplayValue("Documentação revisada.")).toBeInTheDocument();
    expect(
      document.querySelector(
        'input[name="Procedimento principal realizado foi autorizado?"]:checked',
      ),
    ).toBeChecked();
  });
});
