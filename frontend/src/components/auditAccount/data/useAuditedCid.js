import { useEffect, useState } from "react";

import { searchCids } from "../../../services/audit/account/accountCidService";
import { updateAuditedCid } from "../../../services/audit/account/auditedCidService";

/** Controla pesquisa e persistência dos três CIDs opcionais da análise. */
export function useAuditedCid(audit, { updateCid = updateAuditedCid } = {}) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const [cidOverride, setCidOverride] = useState(null);
  const [cid, setCid] = useState("");
  const [selectedCid, setSelectedCid] = useState(null);
  const [cidSuggestions, setCidSuggestions] = useState([]);
  const [cidError, setCidError] = useState("");
  const [isSearchingCid, setIsSearchingCid] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const auditedCids =
    cidOverride && cidOverride.analysisNumber === audit?.nrSeqAnalise
      ? cidOverride.cids
      : audit?.auditedCids || [];

  function updateAuditedCids(cids) {
    setCidOverride({ analysisNumber: audit?.nrSeqAnalise, cids });
  }

  useEffect(() => {
    const term = cid.trim();
    if (!isDialogOpen || selectedCid || term.length < 2) return undefined;
    let active = true;
    const timeout = window.setTimeout(async () => {
      setIsSearchingCid(true);
      try {
        const suggestions = await searchCids(term);
        if (active) setCidSuggestions(suggestions);
      } catch {
        if (active) setCidSuggestions([]);
      } finally {
        if (active) setIsSearchingCid(false);
      }
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [cid, isDialogOpen, selectedCid]);

  function selectCid(item) {
    setIsSearchingCid(false);
    setSelectedCid(item);
    setCid(`${item.code} – ${item.description}`);
    setCidError("");
    setCidSuggestions([]);
  }

  async function validateCid() {
    const code = cid
      .trim()
      .split(/\s*[–-]\s*/)[0]
      .trim();
    if (!code) return null;
    try {
      const item = (await searchCids(code)).find(
        (result) => result.code.toUpperCase() === code.toUpperCase(),
      );
      if (!item) {
        setSelectedCid(null);
        setCidError("CID não encontrado.");
        return null;
      }
      selectCid(item);
      return item;
    } catch {
      setCidError("Não foi possível validar o CID.");
      return null;
    }
  }

  function close() {
    setIsSearchingCid(false);
    setIsDialogOpen(false);
    setPosition(null);
    setCid("");
    setSelectedCid(null);
    setCidSuggestions([]);
    setCidError("");
  }

  function open(targetPosition) {
    const currentCid = auditedCids.find((item) => item.position === targetPosition);
    setPosition(targetPosition);
    setCid(currentCid?.display || "");
    setSelectedCid(currentCid || null);
    setCidSuggestions([]);
    setCidError("");
    setIsDialogOpen(true);
  }

  async function save() {
    const item = selectedCid || (await validateCid());
    if (!item || !position || !audit?.nrSeqAnalise) return;
    setIsSaving(true);
    try {
      const updated = await updateCid(audit.nrSeqAnalise, item.code, position);
      updateAuditedCids(
        updated.auditedCids || [
          ...auditedCids.filter((current) => current.position !== position),
          {
            position,
            code: item.code,
            description: item.description,
            display: `${item.code} – ${item.description}`,
          },
        ],
      );
      close();
    } finally {
      setIsSaving(false);
    }
  }

  async function clear(targetPosition) {
    if (!audit?.nrSeqAnalise) return;
    setIsSaving(true);
    try {
      const updated = await updateCid(audit.nrSeqAnalise, "", targetPosition);
      updateAuditedCids(
        updated.auditedCids || auditedCids.filter((item) => item.position !== targetPosition),
      );
    } finally {
      setIsSaving(false);
    }
  }

  function setSearchTerm(value) {
    setIsSearchingCid(false);
    setCid(value);
    setSelectedCid(null);
    setCidError("");
    if (value.trim().length < 2) setCidSuggestions([]);
  }

  return {
    auditedCid: auditedCids.find((item) => item.position === 1)?.display || audit?.auditedCid || "",
    auditedCids,
    cid,
    cidError,
    cidSuggestions,
    clear,
    close,
    getCid: (targetPosition) =>
      auditedCids.find((item) => item.position === targetPosition) || null,
    isDialogOpen,
    isSaving,
    isSearchingCid,
    open,
    position,
    save,
    selectCid,
    setCid: setSearchTerm,
    validateCid,
  };
}
