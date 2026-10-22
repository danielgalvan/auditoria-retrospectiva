import { useEffect, useState } from "react";

import { getAuditDiscountReasons } from "../../../../../services/audit/discounts/auditDiscountReasonsService";

export function useDiscountReasons(motiveType) {
  const [result, setResult] = useState({ motiveType: null, reasons: [], loadError: "" });

  useEffect(() => {
    let active = true;
    getAuditDiscountReasons(motiveType)
      .then((items) => {
        if (active) setResult({ motiveType, reasons: items, loadError: "" });
      })
      .catch(() => {
        if (active) {
          setResult({
            motiveType,
            reasons: [],
            loadError:
              motiveType === "S"
                ? "Não foi possível carregar os motivos de liberação."
                : "Não foi possível carregar os motivos de glosa.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [motiveType]);

  if (result.motiveType !== motiveType) return { reasons: [], loadError: "" };
  return { reasons: result.reasons, loadError: result.loadError };
}
