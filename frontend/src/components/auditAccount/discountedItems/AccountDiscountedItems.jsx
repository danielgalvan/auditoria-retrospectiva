import { useState } from "react";

import AccountFooter from "../footer/AccountFooter";
import "../guides/AccountGuides.css";
import "./AccountDiscountedItems.css";
import ItemDiscountHistory from "../actions/ItemDiscountHistory";

const fallbackItems = [
  {
    type: "Procedimento",
    date: "10/04",
    start: "08:00",
    end: "08:40",
    description: "Drenagem de abscesso",
    original: 2,
    counted: 1,
    unit: "R$ 320,00",
    discounted: 1,
    percent: "—",
    total: "R$ 320,00",
    finalQuantity: 1,
    final: "R$ 320,00",
  },
  {
    type: "Procedimento",
    date: "07/04",
    start: "09:00",
    end: "09:30",
    description: "Ressonância magnética de crânio",
    original: 1,
    counted: 0,
    unit: "R$ 920,00",
    discounted: 1,
    percent: "100%",
    total: "R$ 920,00",
    finalQuantity: 0,
    final: "R$ 0,00",
  },
  {
    type: "Diária",
    date: "01/04",
    start: "12:00",
    end: "—",
    description: "Diária apartamento",
    original: 6,
    counted: 5,
    unit: "R$ 450,00",
    discounted: 1,
    percent: "—",
    total: "R$ 450,00",
    finalQuantity: 5,
    final: "R$ 2.250,00",
  },
  {
    type: "Taxa",
    date: "02/04",
    start: "14:00",
    end: "16:00",
    description: "Taxa de equipamento — bisturi elétrico",
    original: 2,
    counted: 1,
    unit: "R$ 180,00",
    discounted: 1,
    percent: "—",
    total: "R$ 90,00",
    finalQuantity: 1,
    final: "R$ 270,00",
  },
  {
    type: "Material",
    date: "03/04",
    start: "08:00",
    end: "—",
    description: "Cateter venoso central",
    original: 5,
    counted: 5,
    unit: "R$ 250,00",
    discounted: "—",
    percent: "—",
    total: "R$ 108,00",
    finalQuantity: 5,
    final: "R$ 1.142,00",
  },
  {
    type: "OPM",
    date: "02/04",
    start: "14:00",
    end: "—",
    description: "Placa de titânio",
    original: 2,
    counted: 1,
    unit: "R$ 800,00",
    discounted: 1,
    percent: "—",
    total: "R$ 800,00",
    finalQuantity: 1,
    final: "R$ 2.400,00",
  },
  {
    type: "Honorário",
    date: "02/04",
    start: "14:00",
    end: "16:00",
    description: "Honorário cirúrgico",
    original: 1,
    counted: 1,
    unit: "R$ 600,00",
    discounted: 1,
    percent: "25%",
    total: "R$ 600,00",
    finalQuantity: 1,
    final: "R$ 1.800,00",
  },
];

function AccountDiscountedItems({
  sectionLabel = "Itens glosados",
  items = [],
  isTotalDiscounted,
  onDiscountItem,
}) {
  const [selected, setSelected] = useState(null);
  const displayItems = items.length
    ? items.map((item) => ({
        type: "Item",
        id: item.id,
        startDateTime: item.startDateTime,
        endDateTime: item.endDateTime,
        description: item.type,
        original: item.authorizedQuantity,
        counted: item.contractedQuantity,
        billedQuantity: item.billedQuantity,
        unitValue: item.unitValue,
        currentValue: item.currentValue,
        unit: item.unitValue,
        discountedItemQuantity: item.discountedItemQuantity ?? 0,
        total: item.auditedValue,
        finalQuantity: item.finalQuantity,
        final: calculateFinal(item.currentValue, item.auditedValue),
      }))
    : fallbackItems.map((item) => ({
        ...item,
      startDateTime: `${item.date} ${item.start}`,
      endDateTime: `${item.date} ${item.end}`,
      billedQuantity: item.counted,
      unitValue: item.unit,
      currentValue: item.final,
      discountedItemQuantity: 0,
      }));
  return (
    <section
      className="account-guides discounted-items"
      aria-label={sectionLabel}
      onClick={() => setSelected(null)}
    >
      <div className="account-guides-table-wrap">
        <table className="account-guides-table discounted-items-table">
          <thead>
            <tr>
              <th>Data/hora inicial</th>
              <th>Data/hora final</th>
              <th>Alertas</th>
              <th>Tipo</th>
              <th>Descrição</th>
              <th>Data da glosa</th>
              <th>Qtd. original</th>
              <th>Qtd. contagem</th>
              <th>Vlr. unit. glosado</th>
              <th title="Quantidade de itens glosados">Qtd. item glosa</th>
              <th title="Percentual glosado">% Glosada</th>
              <th title="Valor total glosado">Valor glosa total</th>
              <th title="Quantidade autorizada">Qtd. autorizada</th>
              <th title="Valor final">Valor final</th>
              {!isTotalDiscounted && <th>Ações</th>}
            </tr>
          </thead>
          <tbody>
            {displayItems.map((item, index) => (
              <tr
                key={`${item.type}-${index}`}
                className={selected === index ? "is-selected" : ""}
                onClick={(event) => {
                  event.stopPropagation();
                  setSelected(index);
                }}
              >
                <td>{item.startDateTime}</td>
                <td>{item.endDateTime}</td>
                <td className="guide-alert" />
                <td>{item.type}</td>
                <td>{item.description}</td>
                <td>11/04/2025</td>
                <td>{item.original}</td>
                <td>{item.counted}</td>
                <td>{item.unit}</td>
                <td>{item.discountedItemQuantity}</td>
                <td>
                  {calculateDiscountPercentage(
                    item.discountedItemQuantity,
                    item.billedQuantity,
                  )}
                </td>
                <td
                  className={
                    parseCurrency(item.total) > 0 ? "discount-value" : ""
                  }
                >
                  {item.total}
                </td>
                <td>{item.finalQuantity}</td>
                <td
                  className={parseCurrency(item.final) > 0 ? "final-value" : ""}
                >
                  {item.final}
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
                          id: item.id || `${sectionLabel}-${index}`,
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
                            id: item.id || `${sectionLabel}-${index}`,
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
            ))}
          </tbody>
        </table>
      </div>
      <AccountFooter
        items={
          items.length
            ? items
            : [{ currentValue: "R$ 38.420,00", auditedValue: "R$ 4.514,00" }]
        }
        totalQuantity={displayItems.length}
      />
    </section>
  );
}

function calculateDiscountPercentage(discountedQuantity, billedQuantity) {
  const billed = Number(billedQuantity) || 0;
  const discounted = Number(discountedQuantity) || 0;

  if (!billed) {
    return "0%";
  }

  const percentage = (discounted / billed) * 100;

  return `${new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 2,
  }).format(percentage)}%`;
}

function calculateFinal(total, discount) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(parseCurrency(total) - parseCurrency(discount));
}
function parseCurrency(value) {
  return Number(
    value
      .replace("R$", "")
      .replace(/\./g, "")
      .replace(",", ".")
      .replace(/\s/g, "")
      .trim(),
  );
}

export default AccountDiscountedItems;
