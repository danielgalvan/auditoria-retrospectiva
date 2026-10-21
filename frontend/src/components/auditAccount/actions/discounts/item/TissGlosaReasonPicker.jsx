import { useId, useMemo, useRef, useState } from "react";

import { normalizeFilterText } from "../../../../../utils/normalizeFilterText";

function TissGlosaReasonPicker({
  reasons,
  reasonSequence,
  onReasonChange,
  loading,
  loadError,
  selectedReasonFallback,
  disabledReasonCodes = [],
  required = true,
  onAddReason,
  isAdding = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [hasTyped, setHasTyped] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const listboxId = useId();
  const selectedReason =
    reasons.find((reason) => String(reason.sequence) === reasonSequence) || selectedReasonFallback;
  const disabledCodes = useMemo(
    () => new Set(disabledReasonCodes.map((code) => String(code).trim())),
    [disabledReasonCodes],
  );
  const visibleReasons = useMemo(() => {
    const normalizedSearch = normalizeFilterText(search);
    return reasons.filter(
      (reason) =>
        !normalizedSearch ||
        normalizeFilterText(`${reason.code} ${reason.description}`).includes(normalizedSearch),
    );
  }, [reasons, search]);
  const selectedLabel = selectedReason
    ? `${selectedReason.code} — ${selectedReason.description}${reasons.includes(selectedReason) ? "" : " (inativo)"}`
    : "";

  function openPicker() {
    setSearch("");
    setHasTyped(false);
    setActiveIndex(0);
    setIsOpen(true);
  }

  function selectReason(reason) {
    onReasonChange(String(reason.sequence));
    setSearch("");
    setHasTyped(false);
    setIsOpen(false);
  }

  function clearReason() {
    onReasonChange("");
    setSearch("");
    setHasTyped(false);
    setIsOpen(false);
  }

  function handleKeyDown(event) {
    if (event.key === "Escape") {
      setIsOpen(false);
      setSearch("");
      setHasTyped(false);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!isOpen) openPicker();
      else setActiveIndex((index) => Math.min(index + 1, visibleReasons.length - 1));
    } else if (event.key === "ArrowUp" && isOpen) {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (
      event.key === "Enter" &&
      isOpen &&
      visibleReasons[activeIndex] &&
      !disabledCodes.has(String(visibleReasons[activeIndex].code).trim())
    ) {
      event.preventDefault();
      selectReason(visibleReasons[activeIndex]);
    }
  }

  return (
    <div
      className="discount-tiss-reason-picker"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
      }}
    >
      <label htmlFor={`${listboxId}-input`}>
        Motivo TISS
        {required && (
          <span className="discount-dialog__required-indicator" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <div className="discount-tiss-reason-picker__control">
        <input
          id={`${listboxId}-input`}
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label="Buscar motivo TISS"
          aria-required={required}
          aria-autocomplete="list"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-activedescendant={
            isOpen && !loading && !loadError && visibleReasons[activeIndex]
              ? `${listboxId}-${activeIndex}`
              : undefined
          }
          value={hasTyped ? search : selectedLabel}
          onFocus={openPicker}
          onClick={() => {
            if (!isOpen) openPicker();
          }}
          onChange={(event) => {
            setSearch(event.target.value);
            setHasTyped(true);
            onReasonChange("");
            setIsOpen(true);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Buscar por código ou descrição"
        />
        {selectedReason && (
          <button
            type="button"
            className="discount-tiss-reason-picker__icon-button"
            aria-label="Limpar motivo TISS"
            onMouseDown={(event) => event.preventDefault()}
            onClick={clearReason}
          >
            ×
          </button>
        )}
        <button
          type="button"
          className="discount-tiss-reason-picker__icon-button"
          aria-label={isOpen ? "Fechar lista de motivos TISS" : "Abrir lista de motivos TISS"}
          aria-expanded={isOpen}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => (isOpen ? setIsOpen(false) : openPicker())}
        >
          <span aria-hidden="true">▾</span>
        </button>
      </div>

      {isOpen && (
        <div className="discount-tiss-reason-picker__popup">
          {loading ? (
            <p className="discount-tiss-reason-picker__message" role="status">
              Carregando motivos TISS...
            </p>
          ) : loadError ? (
            <p className="discount-tiss-reason-picker__message" role="status">
              {loadError}
            </p>
          ) : visibleReasons.length === 0 ? (
            <p className="discount-tiss-reason-picker__message">
              {reasons.length
                ? "Nenhum motivo corresponde à pesquisa."
                : "Nenhum motivo TISS está habilitado para uso."}
            </p>
          ) : (
            <div
              id={listboxId}
              className="discount-tiss-reason-picker__listbox"
              role="listbox"
              aria-label="Motivos TISS disponíveis"
            >
              {visibleReasons.map((reason, index) => {
                const isDisabled = disabledCodes.has(String(reason.code).trim());
                return (
                  <div
                    id={`${listboxId}-${index}`}
                    key={reason.sequence}
                    className={`discount-tiss-reason-picker__option${index === activeIndex ? " is-active" : ""}${String(reason.sequence) === reasonSequence ? " is-selected" : ""}${isDisabled ? " is-disabled" : ""}`}
                    role="option"
                    aria-selected={String(reason.sequence) === reasonSequence}
                    aria-disabled={isDisabled}
                    title={
                      isDisabled
                        ? "Este motivo TISS já está ativo neste item."
                        : `${reason.code} — ${reason.description}`
                    }
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => !isDisabled && selectReason(reason)}
                  >
                    <strong>{reason.code}</strong>
                    <span>{reason.description}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      {onAddReason && (
        <div className="discount-tiss-reason-picker__actions">
          <button
            type="button"
            className="discount-tiss-reason-picker__add-button"
            disabled={
              !selectedReason ||
              isAdding ||
              disabledCodes.has(String(selectedReason?.code || "").trim())
            }
            onClick={() => selectedReason && onAddReason(selectedReason)}
          >
            {isAdding ? "Adicionando..." : "Adicionar glosa TISS"}
          </button>
        </div>
      )}
    </div>
  );
}

export default TissGlosaReasonPicker;
