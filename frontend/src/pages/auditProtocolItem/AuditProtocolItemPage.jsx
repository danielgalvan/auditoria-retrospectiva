import { useEffect, useState } from "react";
import { useLocation, useParams } from "react-router-dom";

import AuditProtocolItemDialog from "../../components/auditAccount/occurrences/AuditProtocolItemDialog";
import { consumeAuditProtocolItemContext } from "../../components/auditAccount/occurrences/auditProtocolItemWindow";
import { usePopupParentGuard } from "../../hooks/usePopupParentGuard";

import "./AuditProtocolItemPage.css";

function AuditProtocolItemPage() {
  const { auditNumber } = useParams();
  const { search } = useLocation();
  const [context, setContext] = useState(undefined);

  usePopupParentGuard();

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const contextId = new URLSearchParams(search).get("context");
      const itemContext = consumeAuditProtocolItemContext(contextId);
      setContext(
        itemContext && String(itemContext.auditNumber) === String(auditNumber) ? itemContext : null,
      );
    });

    return () => {
      active = false;
    };
  }, [auditNumber, search]);

  if (context === undefined) {
    return <p role="status">Carregando protocolo do item...</p>;
  }

  if (!context) {
    return (
      <section className="audit-protocol-item-page-error" role="alert">
        <p>Não foi possível carregar o protocolo. Abra-o novamente pelos alertas do item.</p>
        <button type="button" onClick={() => window.close()}>
          Fechar
        </button>
      </section>
    );
  }

  return (
    <AuditProtocolItemDialog
      item={context.item}
      protocols={context.protocols}
      onClose={() => window.close()}
      standalone
    />
  );
}

export default AuditProtocolItemPage;
