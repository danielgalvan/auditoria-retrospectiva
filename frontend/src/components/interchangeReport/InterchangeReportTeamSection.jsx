import { useState } from "react";

import { Block, Field } from "./InterchangeReportFields";

export default function InterchangeReportTeamSection({
  doctors,
  reportDetails,
  onReportDetailChange,
}) {
  return (
    <Block n="8" title="Membro da Equipe">
      <Field label="Médico" className="report-detail-field">
        <AuditorDoctorAutocomplete
          doctors={doctors}
          value={reportDetails.NR_SEQ_GRUPO_MEMBRO_MED || ""}
          onChange={(value) => onReportDetailChange("NR_SEQ_GRUPO_MEMBRO_MED", value || null)}
        />
      </Field>
    </Block>
  );
}

function AuditorDoctorAutocomplete({ doctors, value, onChange }) {
  const [search, setSearch] = useState("");
  const [selectedDoctorCode, setSelectedDoctorCode] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const selectedDoctor = doctors.find((doctor) => String(doctor.code) === String(value));
  const displayedSearch = isEditing ? search : selectedDoctor?.name || search;
  const normalizedSearch = displayedSearch.trim().toLocaleLowerCase("pt-BR");
  const suggestions =
    normalizedSearch.length < 2 || selectedDoctorCode || selectedDoctor
      ? []
      : doctors
          .filter((doctor) => doctor.name.toLocaleLowerCase("pt-BR").includes(normalizedSearch))
          .slice(0, 20);

  function selectDoctor(doctor) {
    setSearch(doctor.name);
    setSelectedDoctorCode(doctor.code);
    setIsEditing(false);
    onChange(doctor.code);
  }

  return (
    <div className="interchange-procedure-autocomplete">
      <input
        value={displayedSearch}
        onChange={(event) => {
          setIsEditing(true);
          setSearch(event.target.value);
          setSelectedDoctorCode("");
        }}
        placeholder="Digite o nome do médico"
        aria-label="Pesquisar médico"
      />
      <input type="hidden" name="nr_seq_grupo_membro_med" value={value || selectedDoctorCode} />
      {suggestions.length > 0 && (
        <ul>
          {suggestions.map((doctor) => (
            <li key={doctor.code}>
              <button type="button" onClick={() => selectDoctor(doctor)}>
                {doctor.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
