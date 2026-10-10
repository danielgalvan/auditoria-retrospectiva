import { useEffect, useState } from "react";
import { searchAuditMessageAuditors } from "../../../services/messages/audit/auditMessageAuditorsService";

/** Pesquisa e seleciona auditores para os campos de mensagem. */
export function useAuditorAutocomplete(initialCode, initialName, readOnly, onSelect) {
  const [suggestions, setSuggestions] = useState([]);
  const [isSelected, setIsSelected] = useState(Boolean(initialCode));
  const [search, setSearch] = useState([initialCode, initialName].filter(Boolean).join(" – "));
  const term = search.trim();
  const shouldSearch = !readOnly && !isSelected && (/^\d+$/.test(term) || term.length >= 2);
  useEffect(() => {
    if (!shouldSearch) return undefined;
    let active = true;
    const timer = window.setTimeout(
      () =>
        searchAuditMessageAuditors(term)
          .then((items) => active && setSuggestions(items))
          .catch(() => active && setSuggestions([])),
      250,
    );
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [shouldSearch, term]);
  return {
    search,
    suggestions,
    shouldSearch,
    change: (value) => {
      setSearch(value);
      setIsSelected(false);
      onSelect(null);
    },
    select: (auditor) => {
      setSearch(`${auditor.value} – ${auditor.label}`);
      setIsSelected(true);
      setSuggestions([]);
      onSelect(auditor);
    },
  };
}
