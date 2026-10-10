import { useEffect, useState } from "react";

import { getAuditDiscountReasons } from "../../../../../services/audit/discounts/auditDiscountReasonsService";

export function useDiscountReasons(motiveType) {
  const [reasons, setReasons] = useState([]);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    getAuditDiscountReasons(motiveType)
      .then((items) => {
        if (active) setReasons(items);
      })
      .catch(() => {
        if (active) setLoadError("Não foi possível carregar os motivos de glosa.");
      });
    return () => {
      active = false;
    };
  }, [motiveType]);

  return { reasons, loadError };
}
