import { useState } from "react";

import AccountFooter from "../footer/AccountFooter";
import "../general/AccountGeneral.css";
import "./AccountHonoraria.css";
import ItemDiscountHistory from "../actions/ItemDiscountHistory";

const guides = [
  {
    number: "88215",
    provider: "Dr. Ricardo Alves",
    currentValue: "R$ 2.400,00",
    auditedValue: "R$ 600,00",
    item: {
      date: "02/04",
      startTime: "14:00",
      endTime: "16:00",
      access: "Única",
      technique: "Convencional",
      currentValue: "R$ 2.400,00",
      auditedValue: "R$ 600,00",
      discountedItemQuantity: 0,
      finalQuantity: 1,
    },
    team: [
      {
        name: "Dr. Ricardo Alves",
        participation: "Cirurgião (70%)",
        document: "123.456.789-00",
        council: "CRM",
        councilNumber: "54321",
        state: "PR",
        specialty: "Cirurgia geral (225125)",
      },
      {
        name: "Dra. Marina Costa",
        participation: "Anestesista (30%)",
        document: "987.654.321-00",
        council: "CRM",
        councilNumber: "12345",
        state: "PR",
        specialty: "Anestesiologia (225151)",
      },
    ],
  },
  {
    number: "88232",
    provider: "Dra. Helena Souza",
    currentValue: "R$ 980,00",
    auditedValue: "R$ 0,00",
    item: {
      date: "04/04",
      startTime: "10:00",
      endTime: "10:40",
      access: "Única",
      technique: "Convencional",
      currentValue: "R$ 980,00",
      auditedValue: "R$ 0,00",
      discountedItemQuantity: 0,
      finalQuantity: 1,
    },
    team: [
      {
        name: "Dra. Helena Souza",
        participation: "Cirurgião (100%)",
        document: "456.789.123-00",
        council: "CRM",
        councilNumber: "33445",
        state: "PR",
        specialty: "Endoscopia (225130)",
      },
    ],
  },
];

function AccountHonoraria({ audit, items, isTotalDiscounted, onDiscountItem }) {
  const honorariaGuides = items.length
    ? items.slice(0, 2).map((item, index) => ({
        number: item.guideNumber || `${88210 + index}`,
        provider: audit?.provider || "Prestador não informado",
        currentValue: item.currentValue,
        auditedValue: item.auditedValue,
        discountedItemQuantity: item.discountedItemQuantity ?? 0,
        item: {
          id: item.id,
          startDateTime: item.startDateTime,
          endDateTime: item.endDateTime,
          access: "Única",
          technique: "Convencional",
          currentValue: item.currentValue,
          auditedValue: item.auditedValue,
          discountedItemQuantity: item.discountedItemQuantity ?? 0,
          finalQuantity: item.finalQuantity,
          billedQuantity: item.billedQuantity,
          unitValue: item.unitValue,
        },
        team: [
          {
            name: audit?.provider || "Profissional não informado",
            participation: "Responsável (100%)",
            document: "—",
            council: "CRM",
            councilNumber: "—",
            state: "—",
            specialty: item.type,
          },
        ],
      }))
    : guides;
  const [expanded, setExpanded] = useState(
    honorariaGuides.map((guide) => guide.number),
  );
  const [selected, setSelected] = useState(null);

  function toggle(number) {
    setSelected(null);
    setExpanded((current) =>
      current.includes(number)
        ? current.filter((value) => value !== number)
        : [...current, number],
    );
  }

  return (
    <section
      className="account-general account-honoraria"
      aria-label="Honorários da conta"
      onClick={() => setSelected(null)}
    >
      <div className="account-guides-list">
        {honorariaGuides.map((guide) => {
          const isExpanded = expanded.includes(guide.number);
          const finalValue = subtract(guide.currentValue, guide.auditedValue);
          return (
            <article
              key={guide.number}
              className={`account-guide${isExpanded ? " is-expanded" : ""}`}
            >
              <button
                type="button"
                className="account-guide-header"
                onClick={() => toggle(guide.number)}
                aria-expanded={isExpanded}
              >
                <span className="account-guide-title">
                  <span className="account-guide-arrow" aria-hidden="true">
                    ›
                  </span>
                  <strong>Guia {guide.number}</strong> — Honorário individual{" "}
                  <span className="guide-status audited">Auditada</span>
                </span>
                <span className="account-guide-values">
                  Valor total: {guide.currentValue} | Valor glosa total:{" "}
                  {guide.auditedValue} | Valor final: {finalValue}
                </span>
              </button>
              {isExpanded && (
                <>
                  <div className="honoraria-details">
                    <Detail label="Guia Operadora" value={guide.number} />
                    <Detail label="Guia Principal" value={guide.number} />
                    <Detail label="Contratado" value={guide.provider} />
                    <Detail label="Tipo Faturamento" value="Honorário médico" />
                  </div>
                  <HonorariumTable
                    guide={guide}
                    selected={selected}
                    onSelect={setSelected}
                    finalValue={finalValue}
                    isTotalDiscounted={isTotalDiscounted}
                    onDiscountItem={onDiscountItem}
                  />
                  <TeamTable
                    guide={guide}
                    selected={selected}
                    onSelect={setSelected}
                  />
                </>
              )}
            </article>
          );
        })}
      </div>
      <AccountFooter items={honorariaGuides} />
    </section>
  );
}

function Detail({ label, value }) {
  return (
    <div className="procedure-detail">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function HonorariumTable({
  guide,
  selected,
  onSelect,
  finalValue,
  isTotalDiscounted,
  onDiscountItem,
}) {
  const id = `${guide.number}-item`;
  const item = guide.item;
  const startDateTime = item.startDateTime || `${item.date} ${item.startTime}`;
  const endDateTime = item.endDateTime || `${item.date} ${item.endTime}`;
  return (
    <div className="account-guide-table-wrap">
      <table className="account-guide-table honoraria-table">
        <thead>
          <tr>
            <th>Data/hora inicial</th>
            <th>Data/hora final</th>
            <th>Alertas</th>
            <th>Via Acesso</th>
            <th>Téc. Utilizada</th>
            <th title="Valor unitário">Valor unit.</th>
            <th>Vlr. unit.</th>
            <th title="Quantidade cobrada">Qtd. cobrada</th>
            <th>Valor total</th>
            <th title="Quantidade de itens glosados">Qtd. item glosa</th>
            <th title="Valor total glosado">Valor glosa total</th>
            <th title="Quantidade autorizada">Qtd. autorizada</th>
            <th>Valor final</th>
            {!isTotalDiscounted && <th>Ações</th>}
          </tr>
        </thead>
        <tbody>
          <tr
            className={selected === id ? "is-selected" : ""}
            onClick={(event) => {
              event.stopPropagation();
              onSelect(id);
            }}
          >
            <td>{startDateTime}</td>
            <td>{endDateTime}</td>
            <td className="material-alerts" />
            <td>{item.access}</td>
            <td>{item.technique}</td>
            <td>{item.currentValue}</td>
            <td>{item.currentValue}</td>
            <td>1</td>
            <td>{item.currentValue}</td>
            <td>{item.discountedItemQuantity ?? 0}</td>
            <td
              className={
                parse(item.auditedValue) > 0 ? "discount-value" : ""
              }
            >
              {item.auditedValue}
            </td>
            <td>{item.finalQuantity ?? 1}</td>
            <td className={parse(finalValue) > 0 ? "final-value" : ""}>
              {finalValue}
            </td>
            {!isTotalDiscounted && (
              <td>
                <button
                  type="button"
                  className="item-discount-button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onDiscountItem({
                      ...item,
                      id: item.id || `honoraria-${guide.number}`,
                      billedQuantity: item.billedQuantity ?? 1,
                      unitValue: item.unitValue || item.currentValue,
                      currentValue: item.currentValue,
                    });
                  }}
                >
                  Glosar Item
                </button>
                {item.discountedItemQuantity > 0 && (
                  <button
                    type="button"
                    className="item-discount-button item-discount-revert-button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onDiscountItem({
                        ...item,
                        id: item.id || `honoraria-${guide.number}`,
                        revertDiscount: true,
                      });
                    }}
                  >
                    Reverter Glosa Total
                  </button>
                )}
                <ItemDiscountHistory item={item} />
              </td>
            )}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function TeamTable({ guide, selected, onSelect }) {
  return (
    <div className="account-guide-table-wrap honoraria-team-wrap">
      <span className="honoraria-team-label">Equipe</span>
      <table className="account-guide-table honoraria-team-table">
        <thead>
          <tr>
            <th>Nome</th>
            <th>Grau de participação</th>
            <th>Cód. operadora/CPF</th>
            <th>Conselho</th>
            <th>Nº conselho</th>
            <th>UF</th>
            <th>Especialidade (CBO)</th>
          </tr>
        </thead>
        <tbody>
          {guide.team.map((member, index) => {
            const id = `${guide.number}-team-${index}`;
            return (
              <tr
                key={member.document}
                className={selected === id ? "is-selected" : ""}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect(id);
                }}
              >
                <td>{member.name}</td>
                <td>{member.participation}</td>
                <td>{member.document}</td>
                <td>{member.council}</td>
                <td>{member.councilNumber}</td>
                <td>{member.state}</td>
                <td>{member.specialty}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function subtract(total, discount) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(parse(total) - parse(discount));
}
function parse(value) {
  return Number(
    value.replace("R$", "").replace(/\./g, "").replace(",", ".").trim(),
  );
}

export default AccountHonoraria;
