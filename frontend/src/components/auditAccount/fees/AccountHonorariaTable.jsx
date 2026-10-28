import { Fragment, useState } from "react";
import { isPositiveCurrency } from "../../../utils/currency";
import { formatOptionalCurrency } from "../../../utils/billingTotals";
import ItemDiscountActions from "../actions/discounts/item/ItemDiscountActions";
import BillingItemAlerts from "../shared/BillingItemAlerts";
import BillingItemHistoryButton from "../shared/BillingItemHistoryButton";
import BillingItemOpinionButton from "../shared/BillingItemOpinionButton";
import BillingItemSelectionCell from "../selection/BillingItemSelectionCell";
import { useAuditValuesVisibility } from "../../../contexts/interfaceConfiguration";
import ChangeHonorariaAccessRouteDialog from "./ChangeHonorariaAccessRouteDialog";

const PARTICIPANT_STATUS = {
  C: { color: "#202020", label: "Cancelado" },
  G: { color: "#e63535", label: "Glosa" },
  L: { color: "#39a95a", label: "Liberado" },
  P: { color: "#b6f04e", label: "Parcialmente liberado" },
  U: { color: "#f2be00", label: "Aguardando ação do usuário" },
};

function AccountHonorariaTable({
  auditNumber,
  transactionId,
  accountNumber,
  items,
  selectedItem,
  onSelect,
  onSelectOccurrenceItem,
  onOpenOccurrences,
  isTotalDiscounted,
  onDiscountItem,
  onAccessRouteChange,
  isReadOnly,
}) {
  const showAuditValues = useAuditValuesVisibility();
  const parentColumnCount = 14 + (showAuditValues ? 3 : 0) + (!isTotalDiscounted ? 1 : 0);
  const [accessRouteItem, setAccessRouteItem] = useState(null);

  return (
    <div className="account-guide-table-wrap account-item-table-scroll">
      <table className="account-guide-table honoraria-table">
        <thead>
          <tr>
            <th title="Selecione itens para glosar ou reverter glosas em lote">Selecionar</th>
            <th>Guia</th>
            <th>Data/hora</th>
            <th>Data/hora inicial</th>
            <th>Data/hora final</th>
            <th title="Indica itens com ocorrências" className="billing-item-occurrence-alert-cell">
              Alertas
            </th>
            <th>Via acesso</th>
            <th>Técnica utilizada</th>
            <th>Procedimento</th>
            <th>Descrição</th>
            <th title="Quantidade cobrada">Qtd. cobrada</th>
            {showAuditValues && <th>Valor total</th>}
            <th title="Quantidade glosada no item">Qtd. glosas</th>
            {showAuditValues && <th>Valor glosa total</th>}
            <th title="Quantidade autorizada">Qtd. autorizada</th>
            <th title="S: quantidade pendente igual a zero. N: quantidade pendente maior que zero.">
              Analisado
            </th>
            {showAuditValues && <th>Valor final</th>}
            {!isTotalDiscounted && <th className="billing-item-actions-cell">Ações</th>}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const itemId = `${accountNumber}-${item.id}`;
            const billedQuantity = Number(item.billedQuantity) || 0;
            const isProcedureFullyGlossed =
              billedQuantity > 0 && (Number(item.discountedItemQuantity) || 0) >= billedQuantity;
            const showParticipantActions =
              !isTotalDiscounted && !isProcedureFullyGlossed && Boolean(item.procedureAccountId);
            return (
              <Fragment key={item.id}>
                <tr
                  className={selectedItem === itemId ? "is-selected" : ""}
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelect(itemId);
                    onSelectOccurrenceItem?.(item);
                  }}
                >
                  <BillingItemSelectionCell
                    item={item}
                    accountNumber={accountNumber}
                    isReadOnly={isReadOnly}
                    isTotalDiscounted={isTotalDiscounted}
                  />
                  <td>{item.guideNumber || "—"}</td>
                  <td>
                    {item.startDateTime ||
                      [item.date, item.startTime].filter(Boolean).join(" ") ||
                      "—"}
                  </td>
                  <td>{item.procedureStartDateTime || "—"}</td>
                  <td>{item.procedureEndDateTime || "—"}</td>
                  <td className="billing-item-occurrence-alert-cell">
                    <BillingItemAlerts
                      item={item}
                      accountNumber={accountNumber}
                      onOpenOccurrences={onOpenOccurrences}
                    />
                  </td>
                  <td>{item.accessRoute || "—"}</td>
                  <td>{item.techniqueUsed || "—"}</td>
                  <td>{item.procedureCode || "—"}</td>
                  <td>
                    <span
                      className="account-item-description"
                      title={item.procedureDescription || undefined}
                    >
                      {item.procedureDescription || "—"}
                    </span>
                  </td>
                  <td>{item.billedQuantity}</td>
                  {showAuditValues && <td>{formatOptionalCurrency(item.currentValue)}</td>}
                  <td>{item.discountedItemQuantity ?? 0}</td>
                  {showAuditValues && (
                    <td className={isPositiveCurrency(item.auditedValue) ? "discount-value" : ""}>
                      {formatOptionalCurrency(item.auditedValue)}
                    </td>
                  )}
                  <td>{item.finalQuantity ?? 0}</td>
                  <td>{item.isAnalyzed ? "S" : "N"}</td>
                  {showAuditValues && (
                    <td className={isPositiveCurrency(item.finalValue) ? "final-value" : ""}>
                      {formatOptionalCurrency(item.finalValue)}
                    </td>
                  )}
                  {!isTotalDiscounted && (
                    <td className="billing-item-actions-cell">
                      <div className="honoraria-row-actions">
                        <ItemDiscountActions
                          item={{ ...item, unitValue: item.currentValue }}
                          onDiscountItem={(selectedItem) =>
                            onDiscountItem({
                              ...selectedItem,
                              accountNumber: selectedItem.accountNumber ?? accountNumber,
                            })
                          }
                          isReadOnly={isReadOnly}
                        />
                        {!item.procedureParticipantId && (
                          <button
                            type="button"
                            className="item-discount-button item-discount-button--icon honoraria-access-route-button"
                            aria-label="Alterar Via de Acesso"
                            title="Alterar Via de Acesso"
                            disabled={isReadOnly}
                            onClick={(event) => {
                              event.stopPropagation();
                              setAccessRouteItem(item);
                            }}
                          >
                            <AccessRouteIcon />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
                {item.participants?.length > 0 && (
                  <tr className="honoraria-participants-row" key={`${item.id}-participants`}>
                    <td colSpan={parentColumnCount}>
                      <section
                        className="honoraria-participants"
                        aria-label={`Participantes do procedimento ${item.procedureCode || ""}`}
                      >
                        <table className="honoraria-participants-table">
                          <thead>
                            <tr>
                              <th>Status</th>
                              <th>Nome</th>
                              <th>Grau de participação</th>
                              <th>Cód. operadora/CPF</th>
                              <th>Conselho</th>
                              <th>Nº conselho</th>
                              <th>UF</th>
                              <th>Especialidade (CBO)</th>
                              {showParticipantActions && (
                                <th className="billing-item-actions-cell">Ações</th>
                              )}
                            </tr>
                          </thead>
                          <tbody>
                            {item.participants.map((participant) => {
                              const status = PARTICIPANT_STATUS[
                                participant.hasActiveGlosa ? "G" : participant.status
                              ] || { color: "#a4a4a4", label: "Status não informado" };
                              const participantItem = {
                                ...item,
                                id: `${item.id}-participant-${participant.id}`,
                                workItemId: item.id,
                                isHonorariaParticipant: true,
                                procedureParticipantId: participant.id,
                                participantName: participant.name,
                                billedQuantity: 1,
                                discountedItemQuantity: participant.hasActiveGlosa ? 1 : 0,
                                finalQuantity: participant.hasActiveGlosa ? 0 : 1,
                                unitValue: 0,
                              };

                              return (
                                <tr key={participant.id}>
                                  <td className="honoraria-participant-status-cell">
                                    <span
                                      className="honoraria-participant-status-dot"
                                      style={{ "--participant-status-color": status.color }}
                                      role="img"
                                      title={status.label}
                                      aria-label={`Status: ${status.label}`}
                                    />
                                  </td>
                                  <td>
                                    <span className="honoraria-participant-name">
                                      {participant.name || "—"}
                                      <BillingItemOpinionButton
                                        item={participantItem}
                                        accountNumber={accountNumber}
                                      />
                                      <BillingItemHistoryButton
                                        item={participantItem}
                                        accountNumber={accountNumber}
                                      />
                                    </span>
                                  </td>
                                  <td>{participant.participationDegree || "—"}</td>
                                  <td>{participant.operatorCodeCpf || "—"}</td>
                                  <td>{participant.council || "—"}</td>
                                  <td>{participant.councilNumber || "—"}</td>
                                  <td>{participant.councilState || "—"}</td>
                                  <td>
                                    {participant.specialty
                                      ? `${participant.specialty}${participant.specialtyCode ? ` (${participant.specialtyCode})` : ""}`
                                      : participant.specialtyCode || "—"}
                                  </td>
                                  {showParticipantActions && (
                                    <td className="billing-item-actions-cell">
                                      <ItemDiscountActions
                                        item={participantItem}
                                        onDiscountItem={(selectedItem) =>
                                          onDiscountItem({
                                            ...selectedItem,
                                            accountNumber:
                                              selectedItem.accountNumber ?? accountNumber,
                                          })
                                        }
                                        isReadOnly={isReadOnly}
                                        canRevert={Boolean(participant.hasActiveGlosa)}
                                      />
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </section>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      {accessRouteItem && (
        <ChangeHonorariaAccessRouteDialog
          auditNumber={auditNumber}
          transactionId={transactionId}
          item={accessRouteItem}
          onClose={() => setAccessRouteItem(null)}
          onSaved={(route) => {
            onAccessRouteChange?.(accessRouteItem, route);
            setAccessRouteItem(null);
          }}
        />
      )}
    </div>
  );
}

function AccessRouteIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
      <circle cx="6" cy="5" r="2" stroke="currentColor" strokeWidth="2" />
      <circle cx="18" cy="19" r="2" stroke="currentColor" strokeWidth="2" />
      <path
        d="M6 7v3a3 3 0 0 0 3 3h6a3 3 0 0 1 3 3v1"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default AccountHonorariaTable;
