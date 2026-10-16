import { Block, Field } from "./InterchangeReportFields";

export default function InterchangeReportTeamSection({
  doctors,
  isNurse = false,
  reportDetails,
  onReportDetailChange,
}) {
  const selectedDoctor = doctors.find(
    (doctor) => String(doctor.code) === String(reportDetails.NR_SEQ_GRUPO_MEMBRO_MED || ""),
  );
  const hasUnavailableSelection = Boolean(reportDetails.NR_SEQ_GRUPO_MEMBRO_MED && !selectedDoctor);

  return (
    <Block n="8" title="Membro da Equipe">
      <Field label="Médico" className="report-detail-field">
        <select
          name="nr_seq_grupo_membro_med"
          value={reportDetails.NR_SEQ_GRUPO_MEMBRO_MED || ""}
          required={isNurse}
          onChange={(event) =>
            onReportDetailChange("NR_SEQ_GRUPO_MEMBRO_MED", event.target.value || null)
          }
          aria-label="Médico"
        >
          <option value="">
            {isNurse && doctors.length === 0 ? "Médico par não disponível" : "Selecione o médico"}
          </option>
          {hasUnavailableSelection && (
            <option value={reportDetails.NR_SEQ_GRUPO_MEMBRO_MED} disabled>
              Médico indisponível no cadastro (código {reportDetails.NR_SEQ_GRUPO_MEMBRO_MED})
            </option>
          )}
          {selectedDoctor && selectedDoctor.active === false && (
            <option value={selectedDoctor.code} disabled>
              {selectedDoctor.name} (desabilitado no cadastro)
            </option>
          )}
          {doctors
            .filter((doctor) => doctor.active !== false)
            .map((doctor) => (
              <option key={doctor.code} value={doctor.code}>
                {doctor.name}
              </option>
            ))}
        </select>
        {isNurse && doctors.length === 0 && (
          <small role="status">
            Não há médico par habilitado para seu usuário. Solicite a configuração em Equipe e
            Usuários.
          </small>
        )}
      </Field>
    </Block>
  );
}
