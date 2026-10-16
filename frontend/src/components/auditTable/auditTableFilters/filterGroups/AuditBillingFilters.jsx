import { AutocompleteFilter, FilterField } from "./FilterFields";

function AuditBillingFilters({
  values,
  setFilter,
  valueFilters,
  providerAutocomplete,
  providerSelected,
  setProviderSelected,
}) {
  function updateProvider(value) {
    setFilter("prestador", value);
    if (providerAutocomplete) {
      setProviderSelected(false);
      setFilter("codPrestador", "");
      providerAutocomplete.onSearch(value);
    }
  }

  return (
    <>
      <FilterField label="Número do lote" htmlFor="numeroLote">
        <input
          id="numeroLote"
          value={values.numeroLote}
          onChange={(event) => setFilter("numeroLote", event.target.value)}
        />
      </FilterField>
      <FilterField label="Protocolo do lote" htmlFor="protocoloLote">
        <input
          id="protocoloLote"
          value={values.protocoloLote}
          onChange={(event) => setFilter("protocoloLote", event.target.value)}
        />
      </FilterField>
      <FilterField label="Lote Prestador" htmlFor="lotePrestador">
        <input
          id="lotePrestador"
          value={values.lotePrestador}
          onChange={(event) => setFilter("lotePrestador", event.target.value)}
        />
      </FilterField>
      <FilterField label="Valor para pesquisa" htmlFor="tipoValor">
        <select
          id="tipoValor"
          value={values.tipoValor}
          onChange={(event) => {
            setFilter("tipoValor", event.target.value);
            if (!event.target.value) {
              setFilter("valorOriginalDe", "");
              setFilter("valorOriginalAte", "");
            }
          }}
        >
          <option value="">Nenhum</option>
          {valueFilters.map((value) => (
            <option key={value.id} value={value.id}>
              {value.label}
            </option>
          ))}
        </select>
      </FilterField>
      <FilterField label="De" htmlFor="valorOriginalDe">
        <input
          id="valorOriginalDe"
          inputMode="decimal"
          placeholder="Ex: 1.000,00"
          value={values.valorOriginalDe}
          disabled={!values.tipoValor}
          onChange={(event) => setFilter("valorOriginalDe", event.target.value)}
        />
      </FilterField>
      <FilterField label="Até" htmlFor="valorOriginalAte">
        <input
          id="valorOriginalAte"
          inputMode="decimal"
          placeholder="Ex: 5.000,00"
          value={values.valorOriginalAte}
          disabled={!values.tipoValor}
          onChange={(event) => setFilter("valorOriginalAte", event.target.value)}
        />
      </FilterField>
      <FilterField label="Cód. prestador" htmlFor="codPrestador">
        <input
          id="codPrestador"
          value={values.codPrestador}
          onChange={(event) => setFilter("codPrestador", event.target.value)}
        />
      </FilterField>
      <AutocompleteFilter
        label="Prestador"
        id="prestador"
        value={values.prestador}
        onChange={updateProvider}
        autocomplete={providerAutocomplete}
        selected={providerSelected}
        onSelect={(item) => {
          setFilter("prestador", item.name);
          setFilter("codPrestador", item.code || item.id);
          setProviderSelected(true);
          providerAutocomplete.onSelect();
        }}
        emptyMessage="Nenhum prestador encontrado."
      />
    </>
  );
}

export default AuditBillingFilters;
