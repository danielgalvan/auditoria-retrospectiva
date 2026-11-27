// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";

import {
  acknowledgeAuditReadOnlyDialog,
  clearResponsibleAccessDecision,
  getStoredAudit,
  getResponsibleAccessDecision,
  isAuditReadOnly,
  getReadOnlyAuditMessage,
  getStartAnalysisDecision,
  setStartAnalysisDecision,
  setResponsibleAccessDecision,
  shouldShowStartAnalysisDialog,
  storeReadOnlyAuditMessage,
  shouldShowAuditReadOnlyDialog,
  startAuditEntry,
} from "./auditEditability";

afterEach(() => globalThis.applicationState.clear());

describe("auditEditability", () => {
  it("reconhece os status finalizados", () => {
    expect(isAuditReadOnly("Atendimento encerrado")).toBe(true);
    expect(isAuditReadOnly("Auditoria técnica finalizada")).toBe(true);
    expect(isAuditReadOnly("Liberado para fechamento")).toBe(true);
    expect(isAuditReadOnly("Em etapa anterior à auditoria técnica")).toBe(true);
    expect(isAuditReadOnly("Em auditoria")).toBe(false);
  });

  it("usa mensagem específica para finalização técnica", () => {
    expect(getReadOnlyAuditMessage("", "AUDITORIA_TECNICA_FINALIZADA")).toBe(
      "A auditoria técnica foi finalizada e não pode ser editada.",
    );
  });

  it("usa mensagem específica antes da auditoria técnica", () => {
    expect(getReadOnlyAuditMessage("", "ETAPA_ANTERIOR_AUDITORIA_TECNICA")).toBe(
      "Esta auditoria ainda será revisada pela auditoria técnica e não pode ser editada.",
    );
  });

  it("usa mensagem específica para liberação para fechamento", () => {
    expect(getReadOnlyAuditMessage("", "L")).toBe(
      "Esta auditoria foi liberada para fechamento e não pode ser editada.",
    );
  });

  it("prioriza a mensagem de bloqueio de permissão retornada pela API", () => {
    globalThis.applicationState.set("selectedAudit", JSON.stringify({ nrSeqAnalise: 9826 }));
    storeReadOnlyAuditMessage(
      9826,
      "Você não é o responsável por esta análise e não pode editá-la.",
    );

    expect(getReadOnlyAuditMessage()).toBe(
      "Você não é o responsável por esta análise e não pode editá-la.",
    );
  });

  it("exibe o diálogo uma vez por entrada a partir da listagem", () => {
    startAuditEntry(9826);

    expect(shouldShowAuditReadOnlyDialog(9826)).toBe(true);
    acknowledgeAuditReadOnlyDialog(9826);
    expect(shouldShowAuditReadOnlyDialog(9826)).toBe(false);

    startAuditEntry(9826);
    expect(shouldShowAuditReadOnlyDialog(9826)).toBe(true);
    expect(shouldShowAuditReadOnlyDialog(9812)).toBe(false);
  });

  it("registra a decisão de não iniciar a análise na entrada atual", () => {
    globalThis.applicationState.set("selectedAudit", JSON.stringify({ nrSeqAnalise: 9826 }));
    startAuditEntry(9826);

    expect(shouldShowStartAnalysisDialog(9826)).toBe(true);
    setStartAnalysisDecision(9826, "declined");
    expect(getStartAnalysisDecision(9826)).toBe("declined");
    expect(shouldShowStartAnalysisDialog(9826)).toBe(false);
    expect(getReadOnlyAuditMessage()).toBe(
      "A análise não foi iniciada e está disponível somente para consulta.",
    );
  });

  it("mantém a escolha de acesso entre telas e a limpa ao iniciar uma nova entrada", () => {
    startAuditEntry(9826);
    setResponsibleAccessDecision(9826, "view");

    expect(getResponsibleAccessDecision(9826)).toBe("view");
    expect(getResponsibleAccessDecision(9812)).toBe("");

    clearResponsibleAccessDecision(9826);
    expect(getResponsibleAccessDecision(9826)).toBe("");

    setResponsibleAccessDecision(9826, "view");

    startAuditEntry(9826);

    expect(getResponsibleAccessDecision(9826)).toBe("");
  });

  it("retorna somente a auditoria selecionada correspondente", () => {
    globalThis.applicationState.set(
      "selectedAudit",
      JSON.stringify({ nrSeqAnalise: 9826, status: "Atendimento encerrado" }),
    );

    expect(getStoredAudit(9826)?.status).toBe("Atendimento encerrado");
    expect(getStoredAudit(9812)).toBeNull();
  });
});
