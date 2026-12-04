import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import SecondConsultationCurrentAttendanceCard from "./SecondConsultationCurrentAttendanceCard";
import SecondConsultationDecisionCard from "./SecondConsultationDecisionCard";
import SecondConsultationPreviousAttendances from "./SecondConsultationPreviousAttendances";

vi.mock("./SecondConsultationCidFields", () => ({
  default: () => <section aria-label="CID test double">CID do atendimento</section>,
}));

afterEach(cleanup);

it("apresenta os dados do atendimento, especialidades e ocorrências das contas", () => {
  render(
    <SecondConsultationCurrentAttendanceCard
      audit={{
        providerCode: "10014",
        provider: "Acir Rachid Filho",
        beneficiary: "Beneficiário da análise",
        cardNumber: "0032000000000001",
        providerSpecialties: [
          { code: "1", description: "Reumatologia", isPrimary: true },
          { code: "2", description: "Cardiologia", isPrimary: false },
        ],
      }}
      auditNumber={5848}
      beneficiaryData={{
        status: "loading",
        beneficiary: { beneficiary: "Bruno Wosch", cardNumber: "0032", age: 42 },
      }}
      cidData={{ status: "loading", cids: [] }}
      beneficiaryNames="Beneficiários consolidados"
      currentAccountSummaries={[
        {
          accountNumber: "28740",
          guideNumber: "443",
          authorizations: "1147",
          requestNumbers: "REQ-1147",
          attendanceDate: "13/11/2026",
          accountInconsistencies: [
            { type: "G", code: "1009", description: "Glosa", observation: "Aberta" },
            { type: "O", code: "O1", description: "Ocorrência", ruleNumber: "R1" },
            { type: "I", code: "I1", description: "Inconsistência" },
            { type: "X", code: "X1", description: "Outro registro" },
          ],
        },
        {
          accountNumber: "28741",
          guideNumber: "444",
          authorizations: "—",
          requestNumbers: "—",
          attendanceDate: "13/11/2026",
          accountInconsistencies: [],
        },
      ]}
    />,
  );

  expect(screen.getByRole("status")).toHaveTextContent("Carregando dados do atendimento");
  expect(screen.getByText("Acir Rachid Filho")).toBeVisible();
  expect(screen.getByText("10014")).toBeVisible();
  expect(screen.getByText("Reumatologia")).toBeVisible();
  expect(screen.getByText("Principal")).toBeVisible();
  expect(screen.getByText("Cardiologia")).toBeVisible();
  expect(screen.getByText("Bruno Wosch")).toBeVisible();
  expect(screen.getByText("42")).toBeVisible();
  expect(screen.getByRole("region", { name: "Guia 443, conta 28740" })).toHaveTextContent(
    "REQ-1147",
  );
  expect(screen.getByText(/Glosa 1009/).closest("li")).toHaveTextContent("Glosa");
  expect(screen.getByText(/Ocorrência O1/).closest("li")).toHaveTextContent("Ocorrência");
  expect(screen.getByText(/Inconsistência I1/).closest("li")).toHaveTextContent("Inconsistência");
  expect(screen.getByText(/Registro X1/).closest("li")).toHaveTextContent("Outro registro");
  expect(screen.getByText("Aberta")).toBeVisible();
  expect(screen.getByText("Regra: R1")).toBeVisible();
});

it("mostra ausência de especialidades e de contas atuais", () => {
  render(
    <SecondConsultationCurrentAttendanceCard
      audit={{ providerCode: "1", provider: "Prestador", providerSpecialties: [] }}
      auditNumber={1}
      beneficiaryData={{ status: "ready", beneficiary: null }}
      cidData={{ status: "ready", cids: [] }}
      currentAccountSummaries={[]}
    />,
  );

  expect(screen.getByText("Não cadastradas")).toBeVisible();
  expect(screen.getByRole("region", { name: "Dados do beneficiário" })).toHaveTextContent("—");
});

it("aciona as opções da decisão, atualiza complemento e exibe estados de carga e erro", () => {
  const setDecision = vi.fn();
  const setDecisionDialog = vi.fn();
  const setComplement = vi.fn();
  const handleSaveDecision = vi.fn();
  const { rerender } = render(
    <SecondConsultationDecisionCard
      decision="sem_acao"
      setDecision={setDecision}
      setDecisionDialog={setDecisionDialog}
      complement=""
      setComplement={setComplement}
      decisionSaving={false}
      decisionLoadState={{ status: "loading" }}
      canEditDecision
      handleSaveDecision={handleSaveDecision}
    />,
  );

  expect(screen.getByRole("status")).toHaveTextContent("Carregando decisão salva");
  expect(screen.getByRole("button", { name: "Sem ação" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Glosar" }));
  expect(setDecision).toHaveBeenCalledWith("glosar");
  expect(setDecisionDialog).toHaveBeenCalledWith(null);
  fireEvent.click(screen.getByRole("button", { name: "Liberar" }));
  expect(setDecision).toHaveBeenCalledWith("liberar");
  fireEvent.change(screen.getByLabelText("Complemento"), { target: { value: "Revisado" } });
  expect(setComplement).toHaveBeenCalledWith("Revisado");
  fireEvent.click(screen.getByRole("button", { name: "Salvar e Sair" }));
  expect(handleSaveDecision).toHaveBeenCalledOnce();

  rerender(
    <SecondConsultationDecisionCard
      decision="liberar"
      setDecision={setDecision}
      setDecisionDialog={setDecisionDialog}
      complement=""
      setComplement={setComplement}
      decisionSaving
      decisionLoadState={{ status: "unavailable" }}
      canEditDecision={false}
      handleSaveDecision={handleSaveDecision}
    />,
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível identificar a guia");
  expect(screen.getByRole("button", { name: "Salvando..." })).toBeDisabled();

  rerender(
    <SecondConsultationDecisionCard
      decision="liberar"
      setDecision={setDecision}
      setDecisionDialog={setDecisionDialog}
      complement=""
      setComplement={setComplement}
      decisionSaving={false}
      decisionLoadState={{ status: "error", error: "Falha ao carregar" }}
      canEditDecision={false}
      handleSaveDecision={handleSaveDecision}
    />,
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Falha ao carregar");
  expect(screen.getByRole("button", { name: "Glosar" })).toBeDisabled();
});

it("lista todos os atendimentos anteriores, aplica moeda e mostra valores ausentes", () => {
  render(
    <SecondConsultationPreviousAttendances
      previousAttendances={[
        {
          currentAccountNumber: "28740",
          accountNumber: "28741",
          guideNumber: "442",
          analysisNumber: "5849",
          protocolNumber: "7537",
          executorName: "Acir Rachid Filho",
          cidCode: "M54.5",
          cidDescription: "Dor lombar",
          attendanceDateTime: "13/11/2026 10:07:08",
          providerGuideCode: "442",
          providerTissGuideNumber: null,
          operatorTissGuideNumber: null,
          procedures: [
            { code: "10101012", description: "Consulta", releasedAmount: 12.5 },
            { code: "10101013", description: "Retorno", releasedAmount: "inválido" },
          ],
        },
        {
          currentAccountNumber: "28740",
          accountNumber: "28742",
          guideNumber: "443",
          procedures: [],
        },
      ]}
    />,
  );

  expect(screen.getByText("Dados das consultas anteriores")).toBeVisible();
  expect(screen.getByText(/M54\.5 - Dor lombar/)).toBeVisible();
  expect(screen.getByText("13/11/2026 10:07:08")).toBeVisible();
  expect(screen.getByText(/12,50/)).toBeVisible();
  expect(screen.getByText("inválido")).toBeVisible();
  expect(screen.getAllByRole("table")).toHaveLength(2);
  expect(screen.getAllByText("—").length).toBeGreaterThan(0);
});

it("informa quando não há consultas anteriores", () => {
  render(<SecondConsultationPreviousAttendances previousAttendances={[]} />);

  expect(
    screen.getByText("Nenhum atendimento anterior correspondente foi encontrado."),
  ).toBeVisible();
});
