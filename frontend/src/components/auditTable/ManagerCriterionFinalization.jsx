import { useEffect, useState } from "react";

import "../shared/StandardButton.css";
import "./CriterionFinalization.css";
import { hasManagementRole } from "../../utils/auditorRoleAccess";
import { useAuthenticatedSessionValue } from "../../utils/authenticatedSession";

let criterionFinalizationWindow = null;
const NOOP = () => {};
const WINDOW_FEATURES = "popup=yes,width=1400,height=950,resizable=yes,scrollbars=yes";

function ManagerCriterionFinalization({ onCompleted = NOOP }) {
  const role = useAuthenticatedSessionValue("profileRole", "");
  const roleName = useAuthenticatedSessionValue("profileRoleName", "");
  const canManage = hasManagementRole(role, roleName);
  const [error, setError] = useState("");

  useEffect(() => {
    function handleFinalizationCompleted(event) {
      if (
        event.origin === window.location.origin &&
        event.source === criterionFinalizationWindow &&
        event.data?.type === "audit-criteria-finalization-completed"
      ) {
        onCompleted();
      }
    }

    window.addEventListener("message", handleFinalizationCompleted);
    return () => window.removeEventListener("message", handleFinalizationCompleted);
  }, [onCompleted]);

  if (!canManage) return null;

  function openFinalizationWindow() {
    setError("");
    criterionFinalizationWindow = window.open(
      "/audits/criteria-finalization",
      "audit-criteria-finalization",
      WINDOW_FEATURES,
    );
    criterionFinalizationWindow?.focus();
    if (!criterionFinalizationWindow) {
      setError(
        "A janela de finalização foi bloqueada. Permita pop-ups para este site e tente novamente.",
      );
    }
  }

  return (
    <div className="manager-criterion-launch">
      <button type="button" className="standard-button" onClick={openFinalizationWindow}>
        Finalizar por critério
      </button>
      {error && (
        <p className="manager-criterion-error manager-criterion-open-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default ManagerCriterionFinalization;
