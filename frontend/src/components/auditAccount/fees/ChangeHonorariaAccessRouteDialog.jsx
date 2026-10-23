import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import {
  getBillingItemAccessRoutes,
  updateAuditBillingItemAccessRoute,
} from "../../../services/audit/items/billingItemsService";
import DiscountDialog from "../actions/discounts/dialogs/DiscountDialog";

function ChangeHonorariaAccessRouteDialog({ auditNumber, transactionId, item, onClose, onSaved }) {
  const [accessRoutes, setAccessRoutes] = useState([]);
  const [selectedCode, setSelectedCode] = useState(String(item.accessRouteCode || ""));
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getBillingItemAccessRoutes(auditNumber)
      .then((routes) => {
        if (active) setAccessRoutes(routes);
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message || "Não foi possível carregar as vias de acesso.");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [auditNumber]);

  async function handleSave() {
    if (!selectedCode || isSaving || isLoading) return;
    const selectedRoute = accessRoutes.find((route) => route.code === selectedCode);
    if (!selectedRoute) return;

    setIsSaving(true);
    setError("");
    try {
      await updateAuditBillingItemAccessRoute(auditNumber, transactionId, item, selectedCode);
      onSaved(selectedRoute);
    } catch (saveError) {
      setError(saveError.message || "Não foi possível alterar a via de acesso.");
      setIsSaving(false);
    }
  }

  return createPortal(
    <DiscountDialog
      title="Alterar Via de Acesso"
      onClose={onClose}
      onConfirm={handleSave}
      confirmLabel={
        isSaving ? <span className="discount-dialog__spinner" aria-label="Salvando" /> : "Salvar"
      }
      confirmDisabled={
        isLoading ||
        isSaving ||
        !selectedCode ||
        selectedCode === String(item.accessRouteCode || "")
      }
    >
      <label htmlFor="honoraria-access-route">Via de acesso</label>
      <select
        id="honoraria-access-route"
        value={selectedCode}
        disabled={isLoading || isSaving}
        onChange={(event) => setSelectedCode(event.target.value)}
      >
        <option value="">Selecione uma via de acesso</option>
        {accessRoutes.map((route) => (
          <option key={route.code} value={route.code}>
            {route.description}
          </option>
        ))}
      </select>
      {isLoading && <p role="status">Carregando vias de acesso...</p>}
      {!isLoading && !error && !accessRoutes.length && (
        <p role="status">Nenhuma via de acesso disponível.</p>
      )}
      {error && (
        <p className="discount-dialog__error" role="alert">
          {error}
        </p>
      )}
    </DiscountDialog>,
    document.body,
  );
}

export default ChangeHonorariaAccessRouteDialog;
