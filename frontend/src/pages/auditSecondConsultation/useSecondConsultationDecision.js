import { useEffect, useState } from "react";

import {
  getSecondConsultationDecision,
  saveSecondConsultationDecision,
} from "../../services/audit/account/secondConsultationDecisionService";

export default function useSecondConsultationDecision({
  audit,
  auditNumber,
  currentGuideSequence,
  handleBack,
}) {
  const decisionRequestKey = `${auditNumber}:${currentGuideSequence ?? ""}`;
  const [decision, setDecision] = useState("sem_acao");
  const [complement, setComplement] = useState("");
  const [loadedDecisionLoadState, setLoadedDecisionLoadState] = useState(null);
  const [decisionSaving, setDecisionSaving] = useState(false);
  const [decisionDialog, setDecisionDialog] = useState(null);

  const decisionLoadState =
    loadedDecisionLoadState?.requestKey === decisionRequestKey
      ? loadedDecisionLoadState
      : {
          requestKey: decisionRequestKey,
          status: currentGuideSequence ? "loading" : "unavailable",
          error: "",
        };

  useEffect(() => {
    if (!audit || !currentGuideSequence) return undefined;

    let active = true;
    getSecondConsultationDecision(auditNumber, currentGuideSequence)
      .then((savedDecision) => {
        if (!active) return;
        setDecision(savedDecision?.decision || "sem_acao");
        setComplement(savedDecision?.complement || "");
        setLoadedDecisionLoadState({
          requestKey: decisionRequestKey,
          status: "ready",
          error: "",
        });
      })
      .catch((error) => {
        if (!active) return;
        setLoadedDecisionLoadState({
          requestKey: decisionRequestKey,
          status: "error",
          error: error.message || "Não foi possível carregar a decisão salva.",
        });
      });

    return () => {
      active = false;
    };
  }, [auditNumber, currentGuideSequence, decisionRequestKey, audit]);

  async function handleSaveDecision() {
    if (!currentGuideSequence) {
      setDecisionDialog({
        title: "Guia não identificada",
        message: "Não foi possível identificar a guia para registrar a decisão.",
      });
      return;
    }
    if (
      decisionLoadState.requestKey !== decisionRequestKey ||
      decisionLoadState.status !== "ready"
    ) {
      setDecisionDialog({
        title: "Decisão ainda não carregada",
        message: "A decisão existente ainda não foi carregada. Tente novamente.",
      });
      return;
    }

    setDecisionSaving(true);
    setDecisionDialog(null);
    try {
      await saveSecondConsultationDecision(auditNumber, currentGuideSequence, decision, complement);
      handleBack({ refreshSearch: true });
    } catch (error) {
      const message = error.message || "Não foi possível salvar a decisão.";
      const decisionWasApplied = message.startsWith("A decisão foi aplicada aos itens");
      setDecisionDialog({
        title: decisionWasApplied
          ? "Decisão aplicada, grupo não finalizado"
          : message.toLocaleLowerCase("pt-BR").includes("motivo padrão")
            ? "Motivo padrão não configurado"
            : "Não foi possível salvar a decisão",
        message,
      });
    } finally {
      setDecisionSaving(false);
    }
  }

  const canEditDecision =
    decisionLoadState.status === "ready" && decisionLoadState.requestKey === decisionRequestKey;

  return {
    decision,
    setDecision,
    complement,
    setComplement,
    decisionSaving,
    decisionDialog,
    setDecisionDialog,
    decisionLoadState,
    canEditDecision,
    handleSaveDecision,
  };
}
