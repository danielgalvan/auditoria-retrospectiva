import { useAuditorAutocomplete } from "../hooks/useAuditorAutocomplete";

export function EditableField({ label, name, value, onChange, readOnly, className = "" }) {
  return (
    <label className={`audit-message-detail-field ${className}`}>
      <span>{label}</span>
      <input name={name} value={value} onChange={onChange} readOnly={readOnly} />
    </label>
  );
}

export function EditableSelect({ label, name, value, options = [], onChange, readOnly }) {
  return (
    <label className="audit-message-detail-field">
      <span>{label}</span>
      <select name={name} value={value} onChange={onChange} disabled={readOnly}>
        <option value="">---</option>
        {value && !options.some((option) => String(option.value) === String(value)) && (
          <option value={value}>{value}</option>
        )}
        {options.map((option) => (
          <option key={option.value} value={String(option.value)}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function AuditorField({ label, codeName, nameName, draft, onChange, readOnly }) {
  const autocomplete = useAuditorAutocomplete(
    draft[codeName],
    draft[nameName],
    readOnly,
    (auditor) => {
      onChange({ target: { name: codeName, value: auditor?.value || "" } });
      onChange({ target: { name: nameName, value: auditor?.label || "" } });
      if (auditor) {
        onChange({ target: { name: "origin_council_number", value: auditor.councilNumber || "" } });
        onChange({ target: { name: "origin_council_uf", value: auditor.councilUf || "" } });
      }
    },
  );

  return (
    <label className="audit-message-detail-field audit-message-detail-auditor">
      <span>{label}</span>
      <div>
        <div className="audit-message-auditor-autocomplete">
          <input
            value={autocomplete.search}
            onChange={(event) => autocomplete.change(event.target.value)}
            readOnly={readOnly}
            autoComplete="off"
            aria-label={label}
          />
          {autocomplete.shouldSearch && autocomplete.suggestions.length > 0 && (
            <ul role="listbox" aria-label="Sugestões de auditor">
              {autocomplete.suggestions.map((auditor) => (
                <li
                  key={auditor.value}
                  role="option"
                  aria-selected="false"
                  onMouseDown={() => autocomplete.select(auditor)}
                >
                  {auditor.value} – {auditor.label}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </label>
  );
}
