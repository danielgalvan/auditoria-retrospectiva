import { useEffect, useState } from "react";

import { getAuditGroupDetails } from "../../../../services/audit/context/auditGroupDetailsService";

export function useAuditGroupDetails(auditNumber) {
  const [state, setState] = useState(() => ({
    auditNumber,
    rows: [],
    isLoading: true,
    error: "",
  }));

  useEffect(() => {
    let active = true;

    getAuditGroupDetails(auditNumber)
      .then((rows) => {
        if (active) setState({ auditNumber, rows, isLoading: false, error: "" });
      })
      .catch((requestError) => {
        if (active) {
          setState({
            auditNumber,
            rows: [],
            isLoading: false,
            error: requestError.message || "Não foi possível carregar os detalhes.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [auditNumber]);

  return state.auditNumber === auditNumber ? state : { rows: [], isLoading: true, error: "" };
}
