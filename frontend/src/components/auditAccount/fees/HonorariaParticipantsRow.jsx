import ItemDiscountActions from "../actions/discounts/item/ItemDiscountActions";
import BillingItemHistoryButton from "../shared/BillingItemHistoryButton";
import BillingItemOpinionButton from "../shared/BillingItemOpinionButton";

const PARTICIPANT_STATUS = {
  C: { color: "#202020", label: "Cancelado" },
  G: { color: "#e63535", label: "Glosa" },
  L: { color: "#39a95a", label: "Liberado" },
  P: { color: "#b6f04e", label: "Parcialmente liberado" },
  U: { color: "#f2be00", label: "Aguardando ação do usuário" },
};

function createParticipantItem(item, participant) {
  return {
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
}

function HonorariaParticipantsRow({
  item,
  colSpan,
  accountNumber,
  showActions,
  onDiscountItem,
  isReadOnly,
}) {
  if (!item.participants?.length) return null;

  return (
    <tr className="honoraria-participants-row">
      <td colSpan={colSpan}>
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
                {showActions && <th className="billing-item-actions-cell">Ações</th>}
              </tr>
            </thead>
            <tbody>
              {item.participants.map((participant) => {
                const status = PARTICIPANT_STATUS[
                  participant.hasActiveGlosa ? "G" : participant.status
                ] || { color: "#a4a4a4", label: "Status não informado" };
                const participantItem = createParticipantItem(item, participant);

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
                    {showActions && (
                      <td className="billing-item-actions-cell">
                        <ItemDiscountActions
                          item={participantItem}
                          onDiscountItem={(selectedItem) =>
                            onDiscountItem({
                              ...selectedItem,
                              accountNumber: selectedItem.accountNumber ?? accountNumber,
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
  );
}

export default HonorariaParticipantsRow;
