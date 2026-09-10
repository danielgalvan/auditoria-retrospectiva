import { useMemo, useState } from "react";
import AccountFooter from "../footer/AccountFooter";
import "./AccountGuides.css";

function AccountGuides({ items }) {
  const [selectedGuide, setSelectedGuide] = useState(null);
  const guides = useMemo(() => {
    const guidesByNumber = new Map();
    items.filter((item) => item.guideNumber).forEach((item) => {
      if (!guidesByNumber.has(item.guideNumber)) {
        guidesByNumber.set(item.guideNumber, {
          number: item.guideNumber,
          provider: item.provider || "Informar Valor",
          issuedDate: item.issuedDate || "Informar Valor",
        });
      }
    });
    return [...guidesByNumber.values()];
  }, [items]);

  return (
    <section className="account-guides" aria-label="Guias da conta" onClick={() => setSelectedGuide(null)}>
      <div className="account-guides-table-wrap">
        <table className="account-guides-table">
          <thead><tr><th>Guia</th><th>Prestador</th><th>Data de emissão</th></tr></thead>
          <tbody>
            {guides.map((guide) => <tr
              key={guide.number}
              className={selectedGuide === guide.number ? "is-selected" : ""}
              onClick={(event) => { event.stopPropagation(); setSelectedGuide(guide.number); }}
            >
              <td><span className="guide-number">{guide.number}</span></td>
              <td>{guide.provider}</td>
              <td>{guide.issuedDate}</td>
            </tr>)}
          </tbody>
        </table>
      </div>
      <AccountFooter items={guides} showValues={false} />
    </section>
  );
}

export default AccountGuides;
