export const OCCURRENCE_TYPES = [
  { code: "A", label: "Alertas" },
  { code: "P", label: "Protocolos" },
];

export default function OccurrenceTypesTab() {
  return (
    <div className="occurrences-catalog-table-wrap">
      <table className="occurrences-catalog-table">
        <thead>
          <tr>
            <th scope="col">Tipo de ocorrência</th>
          </tr>
        </thead>
        <tbody>
          {OCCURRENCE_TYPES.map((type) => (
            <tr key={type.code}>
              <td>{type.label}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
