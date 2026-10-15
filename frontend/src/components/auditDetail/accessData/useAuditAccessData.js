import { useEffect, useState } from "react";

import { getAuditAccessData } from "../../../services/audit/context/auditAccessDataService";

export function useAuditAccessData(auditNumber) {
  const [state, setState] = useState(() => ({
    auditNumber,
    data: null,
    isLoading: true,
    error: "",
  }));

  useEffect(() => {
    let active = true;

    getAuditAccessData(auditNumber)
      .then((data) => {
        if (active) setState({ auditNumber, data, isLoading: false, error: "" });
      })
      .catch((requestError) => {
        if (active) {
          setState({
            auditNumber,
            data: null,
            isLoading: false,
            error: requestError.message || "Não foi possível carregar os dados de acesso.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [auditNumber]);

  return state.auditNumber === auditNumber ? state : { data: null, isLoading: true, error: "" };
}
