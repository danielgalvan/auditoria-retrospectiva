import { useState } from "react";

import {
  deleteAuditTablePreference,
  getAuditTablePreference,
  saveAuditTablePreference,
} from "../../../../services/audit/preferences/auditTablePreferencesService";
import { getDefaultAuditColumnLayout, normalizeAuditColumnLayout } from "../../auditColumns";
import { getAuthenticatedSessionValue } from "../../../../utils/authenticatedSession";

function useAuditColumnPreferenceActions({
  origin,
  getPreference,
  getLayout,
  onPreferenceActivated,
  preferenceType = "layout",
  preferenceLabel = "colunas",
  normalizePreference = normalizeAuditColumnLayout,
  getDefaultPreference = getDefaultAuditColumnLayout,
}) {
  const [loadSource, setLoadSource] = useState("auto");
  const [targetScope, setTargetScope] = useState("user");
  const [currentOrigin, setCurrentOrigin] = useState(origin);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmation, setConfirmation] = useState(null);

  function activatePreference(preference, preferenceOrigin) {
    const normalizedPreference = normalizePreference(preference);
    setCurrentOrigin(preferenceOrigin);
    onPreferenceActivated(normalizedPreference, preferenceOrigin);
  }

  function selectSource(source) {
    setLoadSource(source);
    setConfirmation(null);
    setError("");
    setNotice("");
  }

  function selectTargetScope(scope) {
    setTargetScope(scope);
    setConfirmation(null);
    setError("");
    setNotice("");
  }

  async function loadPreference() {
    setIsBusy(true);
    setError("");
    setNotice("");
    setConfirmation(null);
    try {
      const result = await getAuditTablePreference(preferenceType, loadSource);
      if (!result.found && result.source !== "system") {
        setNotice(
          `Não há configuração salva para ${getOriginLabel(result.source)}. A configuração atual foi mantida.`,
        );
        return;
      }

      const preference = result.found ? result.preference : getDefaultPreference();
      activatePreference(preference, result);
      setNotice(
        result.source === "system"
          ? "Padrão do sistema aplicado. As configurações salvas foram mantidas."
          : `Preferência carregada de ${getOriginLabel(result.source)}.`,
      );
    } catch (requestError) {
      setError(requestError.message || "Não foi possível carregar a preferência.");
    } finally {
      setIsBusy(false);
    }
  }

  async function persistPreference() {
    setIsBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await saveAuditTablePreference(
        preferenceType,
        targetScope,
        (getPreference || getLayout)(),
      );
      const savedOrigin = {
        ...result,
        source: result.targetScope,
        found: true,
      };
      activatePreference(result.preference, savedOrigin);
      setNotice(`Preferência salva em ${getScopeLabel(targetScope)}.`);
      setConfirmation(null);
    } catch (requestError) {
      setError(requestError.message || "Não foi possível salvar a preferência.");
    } finally {
      setIsBusy(false);
    }
  }

  async function savePreference() {
    setIsBusy(true);
    setError("");
    setNotice("");
    setConfirmation(null);
    try {
      const existing = await getAuditTablePreference(preferenceType, targetScope);
      if (existing.found && targetScope !== "user") {
        setConfirmation({
          action: "save",
          scope: targetScope,
          updatedBy: existing.updatedBy,
        });
        return;
      }
      await persistPreference();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível verificar a preferência.");
    } finally {
      setIsBusy(false);
    }
  }

  async function deletePreference() {
    setIsBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await deleteAuditTablePreference(preferenceType, targetScope);
      const nextPreference = result.nextPreference;
      const preference = nextPreference.found
        ? normalizePreference(nextPreference.preference)
        : getDefaultPreference();
      activatePreference(preference, nextPreference);
      setNotice(
        `Configuração de ${getScopeLabel(targetScope)} excluída. ` +
          `Carregada a próxima preferência: ${getOriginLabel(nextPreference.source)}.`,
      );
      setConfirmation(null);
    } catch (requestError) {
      setError(requestError.message || "Não foi possível excluir a preferência.");
    } finally {
      setIsBusy(false);
    }
  }

  async function requestDeletePreference() {
    setIsBusy(true);
    setError("");
    setNotice("");
    setConfirmation(null);
    try {
      const existing = await getAuditTablePreference(preferenceType, targetScope);
      if (!existing.found) {
        setNotice(`Não há configuração salva para ${getScopeLabel(targetScope)}.`);
        return;
      }
      setConfirmation({
        action: "delete",
        scope: targetScope,
        updatedBy: existing.updatedBy,
      });
    } catch (requestError) {
      setError(requestError.message || "Não foi possível verificar a preferência.");
    } finally {
      setIsBusy(false);
    }
  }

  async function confirmAction() {
    if (confirmation?.action === "save") await persistPreference();
    if (confirmation?.action === "delete") await deletePreference();
  }

  function cancelConfirmation() {
    setConfirmation(null);
  }

  function getConfirmationMessage() {
    if (!confirmation) return "";
    const scopeLabel = getScopeLabel(confirmation.scope);
    const updatedBy = confirmation.updatedBy || "outro usuário";
    const profileName = getAuthenticatedSessionValue("profileName") || "perfil atual";
    const profileRoleName = getAuthenticatedSessionValue("profileRoleName") || "";
    const targetName =
      confirmation.scope === "profile" ? profileName : profileRoleName || "área atual";

    if (confirmation.action === "save") {
      return `Já existe uma configuração de ${preferenceLabel} compartilhada para ${targetName}, alterada por ${updatedBy}. Sobrescrevê-la em ${scopeLabel}? A mudança ficará disponível para outras pessoas desse escopo.`;
    }
    if (confirmation.scope === "user") {
      return `Excluir sua configuração de ${preferenceLabel}, alterada por ${updatedBy}? A aplicação carregará a próxima preferência disponível.`;
    }
    return `Excluir a configuração compartilhada de ${preferenceLabel} para ${targetName}, alterada por ${updatedBy}? Outras pessoas desse escopo também deixarão de usá-la; será carregada a próxima preferência disponível.`;
  }

  function getConfirmationLabel() {
    if (!confirmation) return "";
    return confirmation.action === "save" ? "Confirmar sobrescrita" : "Confirmar exclusão";
  }

  return {
    loadSource,
    targetScope,
    currentOrigin,
    isBusy,
    error,
    notice,
    confirmation,
    setLoadSource: selectSource,
    setTargetScope: selectTargetScope,
    loadPreference,
    savePreference,
    requestDeletePreference,
    confirmAction,
    cancelConfirmation,
    getConfirmationMessage,
    getConfirmationLabel,
  };
}

export default useAuditColumnPreferenceActions;

function getScopeLabel(scope) {
  return { user: "Usuário", profile: "Perfil atual", area: "Área do perfil" }[scope] || scope;
}

function getOriginLabel(source) {
  return (
    {
      user: "Usuário",
      profile: "Perfil atual",
      area: "Área do perfil",
      system: "Padrão do sistema",
    }[source] || "Padrão do sistema"
  );
}
