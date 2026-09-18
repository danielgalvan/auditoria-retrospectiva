const DATE_INPUT_SELECTOR = 'input[type="date"], input[type="datetime-local"]';

/**
 * Prevents submitting a native date/date-time input while the user has typed
 * only part of its value. Browsers expose that state through `badInput` even
 * when `input.value` is still an empty string.
 */
export function validateCompleteDateInputs(container, onInvalid) {
  if (!container) return true;

  const invalidInput = [...container.querySelectorAll(DATE_INPUT_SELECTOR)].find(
    (input) => input.validity.badInput || !input.validity.valid,
  );

  if (!invalidInput) return true;

  const message =
    invalidInput.type === "datetime-local"
      ? "Informe uma data e hora válidas."
      : "Informe uma data válida.";
  onInvalid?.({ fieldId: invalidInput.id, message });
  invalidInput.focus();
  return false;
}

export function validateRequiredInputs(container, onInvalid) {
  if (!container) return true;

  const invalidInput = [...container.querySelectorAll("input, select, textarea")].find(
    (input) => !input.disabled && !input.validity.valid,
  );

  if (!invalidInput) return true;

  onInvalid?.({ fieldId: invalidInput.id || invalidInput.name, message: "Campo obrigatório." });
  invalidInput.focus();
  return false;
}
