import { AutocompleteFilter, DateField, FilterField } from "./FilterFields";

function AuditDateAndBeneficiaryFilters({
  values,
  setFilter,
  dateOptions,
  noneDateValue,
  dateTitles,
  dateValidation,
  clearDateValidation,
  beneficiaryAutocomplete,
  beneficiarySelected,
  setBeneficiarySelected,
  responsibleGroups,
}) {
  function updateBeneficiary(value) {
    setFilter("beneficiario", value);
    if (beneficiaryAutocomplete) {
      setBeneficiarySelected(false);
      setFilter("codBeneficiario", "");
      beneficiaryAutocomplete.onSearch(value);
    }
  }

  return (
    <>
      <FilterField label="Data para pesquisa" htmlFor="dataPesquisa">
        <select
          id="dataPesquisa"
          title={dateTitles[values.dataPesquisa]}
          value={values.dataPesquisa}
          onChange={(event) => {
            setFilter("dataPesquisa", event.target.value);
            if (event.target.value === noneDateValue) {
              setFilter("periodoPesquisa", "");
              setFilter("periodoConta", "");
            }
          }}
        >
          {dateOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </FilterField>
      <DateField
        id="periodoPesquisa"
        label="Período de pesquisa de"
        value={values.periodoPesquisa}
        disabled={values.dataPesquisa === noneDateValue}
        validation={dateValidation}
        onChange={(value) => {
          setFilter("periodoPesquisa", value);
          clearDateValidation();
        }}
      />
      <DateField
        id="periodoConta"
        label="Até"
        value={values.periodoConta}
        min={values.periodoPesquisa}
        disabled={values.dataPesquisa === noneDateValue}
        validation={dateValidation}
        onChange={(value) => {
          setFilter("periodoConta", value);
          clearDateValidation();
        }}
      />
      <FilterField label="Nº carteirinha" htmlFor="codBeneficiario">
        <input
          id="codBeneficiario"
          value={values.codBeneficiario}
          onChange={(event) => setFilter("codBeneficiario", event.target.value)}
        />
      </FilterField>
      <AutocompleteFilter
        label="Beneficiário"
        id="beneficiario"
        value={values.beneficiario}
        onChange={updateBeneficiary}
        autocomplete={beneficiaryAutocomplete}
        selected={beneficiarySelected}
        onSelect={(item) => {
          setFilter("beneficiario", item.name);
          setFilter("codBeneficiario", item.id);
          setBeneficiarySelected(true);
          beneficiaryAutocomplete.onSelect();
        }}
        emptyMessage="Nenhum beneficiário encontrado."
      />
      <FilterField label="Nº guia (operadora)" htmlFor="numeroGuiaOperadora">
        <input
          id="numeroGuiaOperadora"
          value={values.numeroGuiaOperadora}
          onChange={(event) => setFilter("numeroGuiaOperadora", event.target.value)}
        />
      </FilterField>
      <FilterField label="Tipo beneficiário" htmlFor="tipoBeneficiario">
        <select
          id="tipoBeneficiario"
          value={values.tipoBeneficiario}
          onChange={(event) => setFilter("tipoBeneficiario", event.target.value)}
        >
          <option value="">Ambos</option>
          <option value="local">Local</option>
          <option value="interchange">Intercâmbio</option>
        </select>
      </FilterField>
      <FilterField label="Grupo auditor" htmlFor="grupoAuditor">
        <select
          id="grupoAuditor"
          value={values.grupoAuditor}
          onChange={(event) => setFilter("grupoAuditor", event.target.value)}
        >
          <option value="">Todas</option>
          {responsibleGroups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.name}
            </option>
          ))}
        </select>
      </FilterField>
      <label className="manager-user-filter" htmlFor="usuarioGestor">
        <input
          id="usuarioGestor"
          type="checkbox"
          checked={values.usuarioGestor}
          onChange={(event) => setFilter("usuarioGestor", event.target.checked)}
        />
        Usuário gestor
      </label>
    </>
  );
}

export default AuditDateAndBeneficiaryFilters;
