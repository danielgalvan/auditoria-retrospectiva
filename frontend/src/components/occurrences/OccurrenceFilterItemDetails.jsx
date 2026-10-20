import {
  displayValue,
  getFilterItemDetailRows,
} from "../../pages/occurrences/occurrenceDetailUtils";

import "./OccurrenceFilterItemDetails.css";

function OccurrenceFilterItemDetails({ item }) {
  return (
    <dl className="occurrence-filter-item-details">
      {getFilterItemDetailRows(item).map((row, rowIndex) => (
        <div className="occurrence-filter-item-details-row" key={`detail-row-${rowIndex}`}>
          {row.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{displayValue(value)}</dd>
            </div>
          ))}
        </div>
      ))}
    </dl>
  );
}

export default OccurrenceFilterItemDetails;
