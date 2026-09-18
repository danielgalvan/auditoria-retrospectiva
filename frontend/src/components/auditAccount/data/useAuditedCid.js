import { useEffect, useState } from "react";

import { searchCids } from "../../../services/accountCidService";
import { updateAuditedCid } from "../../../services/auditedCidService";

/** Controla pesquisa, validação e gravação do CID auditado da conta. */
export function useAuditedCid(audit, accountNumber) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [cid, setCid] = useState("");
  const [selectedCid, setSelectedCid] = useState(null);
  const [cidSuggestions, setCidSuggestions] = useState([]);
  const [cidError, setCidError] = useState("");
  const [isSearchingCid, setIsSearchingCid] = useState(false);
  const [auditedCid, setAuditedCid] = useState();
  const [isSaving, setIsSaving] = useState(false);
  useEffect(() => {
    const term = cid.trim();
    if (!isDialogOpen || selectedCid || term.length < 2) return undefined;
    const timeout = window.setTimeout(async () => {
      setIsSearchingCid(true);
      try {
        setCidSuggestions(await searchCids(term));
      } catch {
        setCidSuggestions([]);
      } finally {
        setIsSearchingCid(false);
      }
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [cid, isDialogOpen, selectedCid]);
  function selectCid(item) {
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
    setIsDialogOpen(false);
    setCid("");
    setSelectedCid(null);
    setCidSuggestions([]);
    setCidError("");
  }
  async function save() {
    const item = selectedCid || (await validateCid());
    if (!item) return;
    setIsSaving(true);
    try {
      const updated = await updateAuditedCid(audit.nrSeqAnalise, accountNumber, item.code);
      setAuditedCid(updated.auditedCid);
      close();
    } finally {
      setIsSaving(false);
    }
  }
  async function clear() {
    setIsSaving(true);
    try {
      const updated = await updateAuditedCid(audit.nrSeqAnalise, accountNumber, "");
      setAuditedCid(updated.auditedCid);
    } finally {
      setIsSaving(false);
    }
  }
  return {
    auditedCid: auditedCid ?? audit?.auditedCid ?? "",
    cid,
    cidError,
    cidSuggestions,
    clear,
    close,
    isDialogOpen,
    isSaving,
    isSearchingCid,
    open: () => setIsDialogOpen(true),
    save,
    selectCid,
    setCid: (value) => {
      setCid(value);
      setSelectedCid(null);
      setCidError("");
      if (value.trim().length < 2) setCidSuggestions([]);
    },
    validateCid,
  };
}
