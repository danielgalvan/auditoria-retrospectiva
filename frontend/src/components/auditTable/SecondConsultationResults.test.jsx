import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import SecondConsultationResults from "./SecondConsultationResults";

afterEach(cleanup);

it("agrupa guias selecionadas por prestador e cooperado da conta", () => {
  const onAuditOpen = vi.fn();
  const audit = {
    nrSeqAnalise: 10,
    providerCode: "12",
    provider: "Prestador A",
    beneficiary: "Beneficiário A",
    cardNumber: "0032000000000001",
    currentGuides: [
      { guideSequence: 101, guideNumber: "G-101", accountNumbers: ["1"] },
      { guideSequence: 102, guideNumber: "G-102", accountNumbers: ["2"] },
      { guideSequence: 103, guideNumber: "G-103", accountNumbers: ["3"] },
    ],
    accountCooperators: [
      {
        accountNumber: "1",
        cooperatorStatus: "identified",
        cooperatorKey: "F:1",
        cooperatorName: "Dra. A",
        beneficiaryName: "Beneficiário da conta A",
      },
      {
        accountNumber: "2",
        cooperatorStatus: "identified",
        cooperatorKey: "F:2",
        cooperatorName: "Dr. B",
        beneficiaryName: "Beneficiário da conta B",
      },
      { accountNumber: "3", cooperatorStatus: "ambiguous" },
    ],
    accountAttendanceDates: { 1: "10/11/2026", 2: "11/11/2026" },
    guideAuthorizations: [
      { accountNumber: "1", authorization: "AUT-A" },
      { accountNumber: "2", authorization: "AUT-B" },
    ],
    previousAttendances: [
      { currentAccountNumber: "1", guideNumber: "ANTERIOR", intervalDays: 2 },
      { currentAccountNumber: "1", guideNumber: "ANTERIOR-2", intervalDays: 0 },
      { currentAccountNumber: "2", guideNumber: "ANTERIOR-3", intervalDays: 12 },
    ],
  };
  render(<SecondConsultationResults audits={[audit]} onAuditOpen={onAuditOpen} />);
  expect(screen.getByText("Prestador")).toBeInTheDocument();
  expect(screen.getByText("Quantidade de Segundas Consultas")).toBeInTheDocument();
  const provider = screen.getByRole("button", {
    name: "12 - Prestador A, 3 segundas consultas",
  });
  expect(provider).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByText("G-101")).not.toBeInTheDocument();
  fireEvent.click(provider);
  expect(provider).toHaveAttribute("aria-expanded", "true");
  const sectionA = screen.getByRole("heading", { name: "Cooperado: Dra. A" }).closest("section");
  const guideTable = within(sectionA).getByRole("table");
  expect(
    within(guideTable)
      .getAllByRole("columnheader")
      .map((header) => header.textContent),
  ).toEqual(["Guia", "Autorização", "Data", "Beneficiário", "Quantidade de dias", "Ações"]);
  expect(
    within(guideTable).queryByRole("columnheader", { name: "Análise" }),
  ).not.toBeInTheDocument();
  expect(within(sectionA).getByText("G-101")).toBeInTheDocument();
  expect(within(sectionA).getByText("AUT-A")).toBeInTheDocument();
  expect(
    within(sectionA).getByText("0032000000000001 - Beneficiário da conta A"),
  ).toBeInTheDocument();
  expect(within(sectionA).getByText("10/11/2026")).toBeInTheDocument();
  expect(within(sectionA).getByText(/0 dias, 2 dias/)).toBeInTheDocument();
  const historyButton = within(sectionA).getByRole("button", { name: "Ver histórico" });
  expect(historyButton).toBeInTheDocument();
  expect(historyButton).not.toHaveTextContent("comparação");
  fireEvent.click(historyButton);
  expect(
    screen.getByRole("dialog", { name: "Atendimentos anteriores — análise nº 10" }),
  ).toBeInTheDocument();
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Fechar" }));
  expect(within(sectionA).queryByText("G-102")).not.toBeInTheDocument();
  expect(within(sectionA).queryByText("Beneficiário da conta B")).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Cooperado: Dr. B" })).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Cooperado: Vínculo de cooperado ambíguo" }),
  ).toBeInTheDocument();
  fireEvent.click(within(sectionA).getByRole("button", { name: "Auditar" }));
  expect(onAuditOpen).toHaveBeenCalledWith(audit, { currentPage: 1, itemsPerPage: 10 }, ["1"]);
});

it("identifica explicitamente contas cuja guia não pode ser reconhecida", () => {
  const audit = {
    nrSeqAnalise: 20,
    providerCode: "12",
    provider: "Prestador A",
    currentGuides: [{ guideSequence: null, guideNumber: "", accountNumbers: ["200"] }],
    accountCooperators: [{ accountNumber: "200", beneficiaryName: "Beneficiário" }],
  };
  render(<SecondConsultationResults audits={[audit]} onAuditOpen={vi.fn()} />);
  const provider = screen.getByRole("button", {
    name: "12 - Prestador A, 1 segunda consulta",
  });
  fireEvent.click(provider);
  expect(screen.getByText("Guia não identificada · conta(s) 200")).toBeInTheDocument();
});

it("omite o rótulo de cooperado quando ele apenas repete o prestador", () => {
  const audit = {
    nrSeqAnalise: 21,
    providerCode: "429830",
    provider: "Ana Paula Boguchewski",
    currentGuides: [{ guideSequence: 457, guideNumber: "457", accountNumbers: ["200"] }],
    accountCooperators: [
      {
        accountNumber: "200",
        cooperatorStatus: "identified",
        cooperatorKey: "P:429830",
        cooperatorName: "Ana Paula Boguchewski",
      },
    ],
  };

  render(<SecondConsultationResults audits={[audit]} onAuditOpen={vi.fn()} />);
  fireEvent.click(
    screen.getByRole("button", { name: "429830 - Ana Paula Boguchewski, 1 segunda consulta" }),
  );

  expect(screen.queryByRole("heading", { name: /Cooperado:/ })).not.toBeInTheDocument();
  expect(screen.getByText("457")).toBeInTheDocument();
});

it("conta cada guia selecionada uma vez no resumo do prestador", () => {
  const audits = [
    {
      nrSeqAnalise: 1,
      providerCode: "12",
      provider: "Prestador A",
      currentGuides: [{ guideSequence: 501, guideNumber: "G-1", accountNumbers: ["1", "2"] }],
    },
    {
      nrSeqAnalise: 2,
      providerCode: "12",
      provider: "Prestador A",
      currentGuides: [
        { guideSequence: 501, guideNumber: "G-1", accountNumbers: ["3"] },
        { guideSequence: 502, guideNumber: "G-2", accountNumbers: ["4"] },
      ],
    },
  ];

  render(<SecondConsultationResults audits={audits} onAuditOpen={vi.fn()} />);

  expect(
    screen.getByRole("button", { name: "12 - Prestador A, 2 segundas consultas" }),
  ).toBeInTheDocument();
});

it("mantém prestadores diferentes separados mesmo com o mesmo nome", () => {
  const audits = [
    { nrSeqAnalise: 1, providerCode: "1", provider: "Prestador", currentGuides: [] },
    { nrSeqAnalise: 2, providerCode: "2", provider: "Prestador", currentGuides: [] },
  ];
  render(<SecondConsultationResults audits={audits} onAuditOpen={vi.fn()} />);
  expect(screen.getAllByRole("button", { name: /Prestador/ })).toHaveLength(2);
});

it("pagina prestadores sem dividir suas guias", () => {
  const audits = Array.from({ length: 11 }, (_, index) => ({
    nrSeqAnalise: index + 1,
    providerCode: String(index + 1),
    provider: `Prestador ${index + 1}`,
    currentGuides: [],
  }));
  render(<SecondConsultationResults audits={audits} onAuditOpen={vi.fn()} />);
  expect(screen.queryByRole("button", { name: /Prestador 11/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Próxima página" }));
  expect(screen.getByRole("button", { name: /Prestador 11/ })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Prestador 1 Código/ })).not.toBeInTheDocument();
});
