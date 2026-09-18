import { useEffect, useState } from "react";

import { getAuditMessageAuditorTypes } from "../../services/auditMessageAuditorTypesService";
import { getAuditMessageCouncilUfs } from "../../services/auditMessageCouncilUfsService";

/** Carrega os catálogos necessários para edição de mensagens entre operadoras. */
export function useAuditMessageCatalogs() {
  const [auditorTypes, setAuditorTypes] = useState([]);
  const [councilUfs, setCouncilUfs] = useState([]);
  useEffect(() => {
    let active = true;
    getAuditMessageAuditorTypes()
      .then((types) => active && setAuditorTypes(types))
      .catch(() => active && setAuditorTypes([]));
    getAuditMessageCouncilUfs()
      .then((ufs) => active && setCouncilUfs(ufs))
      .catch(() => active && setCouncilUfs([]));
    return () => {
      active = false;
    };
  }, []);
  return { auditorTypes, councilUfs };
}
