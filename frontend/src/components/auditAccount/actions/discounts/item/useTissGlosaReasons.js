import { useEffect, useState } from "react";

import { getAuditTissGlosaReasons } from "../../../../../services/audit/discounts/auditTissGlosaReasonsService";

export function useTissGlosaReasons() {
  const [reasons, setReasons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    getAuditTissGlosaReasons()
      .then((items) => {
        if (active) setReasons(items);
      })
      .catch(() => {
        if (active) setLoadError("Não foi possível carregar os motivos TISS de glosa.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return { reasons, loading, loadError };
}
