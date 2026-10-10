import { Block } from "./InterchangeReportFields";
import { UTILIZATION_FIELDS, UTILIZATION_NAMES } from "../interchangeReportConfig";
import "./InterchangeReportUtilizationSection.css";

export default function InterchangeReportUtilizationSection({
  notApplicableUtilizations,
  reportDetails,
  onNotApplicableUtilizationsChange,
  onReportDetailChange,
}) {
  return (
    <Block n="6" title="Utilizações">
      <div className="report-table-scroll utilization-table-scroll">
        <table className="utilizations-table">
          <thead>
            <tr>
              <th>Utilizações relevantes</th>
              <th>Descrição / indicação</th>
              <th>Posologia</th>
              <th>Não se aplica</th>
            </tr>
          </thead>
          <tbody>
            {UTILIZATION_NAMES.map((name) => {
              const isNotApplicable = notApplicableUtilizations[name];
              const [flagField, descriptionField, posologyField] = UTILIZATION_FIELDS[name];

              return (
                <tr key={name}>
                  <td>{name}</td>
                  <td>
                    <input
                      className={
                        !isNotApplicable && !reportDetails[descriptionField]?.trim()
                          ? "utilization-required-input"
                          : ""
                      }
                      placeholder="Descrição / indicação"
                      disabled={isNotApplicable}
                      required={!isNotApplicable}
                      aria-required={!isNotApplicable}
                      value={reportDetails[descriptionField] || ""}
                      onChange={(event) =>
                        onReportDetailChange(descriptionField, event.target.value)
                      }
                    />
                  </td>
                  <td>
                    <input
                      className={
                        !isNotApplicable && !reportDetails[posologyField]?.trim()
                          ? "utilization-required-input"
                          : ""
                      }
                      placeholder="Posologia"
                      disabled={isNotApplicable}
                      required={!isNotApplicable}
                      aria-required={!isNotApplicable}
                      value={reportDetails[posologyField] || ""}
                      onChange={(event) => onReportDetailChange(posologyField, event.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      className="utilization-checkbox"
                      type="checkbox"
                      checked={isNotApplicable}
                      onChange={(event) => {
                        const isChecked = event.target.checked;
                        onNotApplicableUtilizationsChange((utilizations) => ({
                          ...utilizations,
                          [name]: isChecked,
                        }));
                        onReportDetailChange(flagField, isChecked ? "no" : "yes");
                      }}
                      aria-label={`Não se aplica: ${name}`}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Block>
  );
}
