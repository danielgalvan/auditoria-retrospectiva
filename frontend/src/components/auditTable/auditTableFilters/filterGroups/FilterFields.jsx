function FilterField({ label, htmlFor, children }) {
  return (
    <div className="filter-field">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
    </div>
  );
}

function DateField({ id, label, value, min, disabled, validation, onChange }) {
  const invalid = validation?.fieldId === id;

  return (
    <div className="filter-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="date"
        value={value}
        min={min || undefined}
        disabled={disabled}
        className={invalid ? "filter-invalid-input" : ""}
        aria-invalid={invalid}
        onChange={(event) => onChange(event.target.value)}
      />
      {invalid && <span className="filter-validation-message">{validation.message}</span>}
    </div>
  );
}

function AutocompleteFilter({
  label,
  id,
  value,
  onChange,
  autocomplete,
  selected,
  onSelect,
  emptyMessage,
  invalid = false,
  validationMessage,
  validationId,
}) {
  return (
    <FilterField label={label} htmlFor={id}>
      <div className="beneficiary-autocomplete">
        <input
          id={id}
          autoComplete="off"
          value={value}
          className={invalid ? "filter-invalid-input" : ""}
          aria-invalid={invalid}
          aria-describedby={validationId}
          onChange={(event) => onChange(event.target.value)}
        />
        {invalid && (
          <span id={validationId} className="filter-validation-tooltip" role="alert">
            {validationMessage}
          </span>
        )}
        {autocomplete && !selected && value.trim().length >= 3 && (
          <div
            className="beneficiary-suggestions"
            role="listbox"
            aria-label={`Sugestões de ${label.toLowerCase()}`}
          >
            {autocomplete.isSearching && <span>Buscando {label.toLowerCase()}…</span>}
            {!autocomplete.isSearching &&
              autocomplete.suggestions.map((item) => (
                <button key={item.id} type="button" role="option" onClick={() => onSelect(item)}>
                  {item.name} ({item.code || item.id})
                </button>
              ))}
            {!autocomplete.isSearching && autocomplete.suggestions.length === 0 && (
              <span>{emptyMessage}</span>
            )}
          </div>
        )}
      </div>
    </FilterField>
  );
}

export { AutocompleteFilter, DateField, FilterField };
