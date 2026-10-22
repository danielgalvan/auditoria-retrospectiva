import { useEffect, useMemo, useState } from "react";
import { formatCurrency, parseCurrency } from "../../../../../utils/currency";
import { getAuditOccurrences } from "../../../../../services/audit/observations/auditOccurrencesService";
import { addTissGlosaToBillingItem } from "../../../../../services/audit/items/billingItemsService";
import DiscountDialog from "../dialogs/DiscountDialog";
import DiscountReasonFields from "./DiscountReasonFields";
import { useDiscountReasons } from "./useDiscountReasons";
import { useTissGlosaReasons } from "./useTissGlosaReasons";
import {
  useAuditValuesVisibility,
  useInterfaceConfiguration,
} from "../../../../../contexts/interfaceConfiguration";

function ItemDiscountDialog({
  auditNumber,
  transactionId,
  item,
  onClose,
  onConfirm,
  isSaving = false,
  submitError = "",
}) {
  const showAuditValues = useAuditValuesVisibility();
  const { discountQuantityInput = "discounted" } = useInterfaceConfiguration();
  const isReleasedQuantityInput = discountQuantityInput === "released";
  const totalQuantity = Number(item.billedQuantity) || 0;
  const initialDiscountedQuantity = Number(item.discountedItemQuantity) || 0;
  const [reason, setReason] = useState(item.discountReason || "");
  const [tissReasonSequence, setTissReasonSequence] = useState("");
  const [notes, setNotes] = useState(item.discountNotes || "");
  const [currentGlosas, setCurrentGlosas] = useState([]);
  const [currentGlosasLoading, setCurrentGlosasLoading] = useState(true);
  const [currentGlosasError, setCurrentGlosasError] = useState("");
  const [isAddingTissReason, setIsAddingTissReason] = useState(false);
  const [tissAddError, setTissAddError] = useState("");
  const { reasons, loadError } = useDiscountReasons("N");
  const {
    reasons: tissReasons,
    loading: tissReasonsLoading,
    loadError: tissReasonsLoadError,
  } = useTissGlosaReasons();
  useEffect(() => {
    let active = true;

    async function loadCurrentGlosas() {
      if (!auditNumber || !item.accountNumber) {
        if (active) {
          setCurrentGlosas([]);
          setCurrentGlosasLoading(false);
        }
        return;
      }

      setCurrentGlosasLoading(true);
      setCurrentGlosasError("");
      try {
        const response = await getAuditOccurrences(auditNumber, item.accountNumber, item);
        if (active) {
          setCurrentGlosas(getCurrentItemGlosas(response.occurrences || [], item));
        }
      } catch (requestError) {
        if (active) {
          setCurrentGlosas([]);
          setCurrentGlosasError(
            requestError.message || "Não foi possível carregar as glosas atuais.",
          );
        }
      } finally {
        if (active) setCurrentGlosasLoading(false);
      }
    }

    loadCurrentGlosas();
    return () => {
      active = false;
    };
  }, [auditNumber, item]);
  const selectedReason =
    reasons.find((option) => option.id === reason) ||
    reasons.find((option) => option.description === reason);
  const selectedTissReason =
    tissReasons.find((option) => String(option.sequence) === tissReasonSequence) ||
    (item.tissReasonSequence &&
    String(item.tissReasonSequence) === tissReasonSequence &&
    item.tissReasonDescription
      ? {
          sequence: item.tissReasonSequence,
          code: item.tissReasonCode,
          description: item.tissReasonDescription,
        }
      : null);
  const requiresOpinion = false;
  const activeTissCodes = useMemo(
    () =>
      currentGlosas
        .filter((occurrence) => occurrence.active && occurrence.code)
        .map((occurrence) => String(occurrence.code).trim()),
    [currentGlosas],
  );
  const [quantityInputs, setQuantityInputs] = useState({
    discounted: initialDiscountedQuantity > 0 ? String(initialDiscountedQuantity) : "",
    released: String(Math.max(0, totalQuantity - initialDiscountedQuantity)),
  });
  const [error, setError] = useState("");

  const unitValue = parseCurrency(item.unitValue);
  const totalValue = parseCurrency(item.currentValue);
  const enteredQuantity = isReleasedQuantityInput
    ? quantityInputs.released
    : quantityInputs.discounted;
  const enteredNumber = Number(enteredQuantity) || 0;
  const currentDiscountedQuantity =
    enteredQuantity === ""
      ? 0
      : Math.min(
          totalQuantity,
          Math.max(0, isReleasedQuantityInput ? totalQuantity - enteredNumber : enteredNumber),
        );
  const isTotalItemDiscount = totalQuantity > 0 && currentDiscountedQuantity >= totalQuantity;
  const isValidItemDiscount =
    totalQuantity > 0 &&
    currentDiscountedQuantity > 0 &&
    currentDiscountedQuantity <= totalQuantity;
  const discountValue = isTotalItemDiscount ? totalValue : currentDiscountedQuantity * unitValue;
  const authorizedQuantity = totalQuantity - currentDiscountedQuantity;
  const finalValue = totalValue - discountValue;
  const canConfirm = Boolean(
    !currentGlosasLoading &&
    !currentGlosasError &&
    !isAddingTissReason &&
    selectedReason &&
    enteredQuantity !== "" &&
    isValidItemDiscount,
  );

  async function handleAddTissReason(tissReason) {
    if (!tissReason || isAddingTissReason) return;

    setIsAddingTissReason(true);
    setTissAddError("");
    try {
      const response = await addTissGlosaToBillingItem(
        auditNumber,
        transactionId,
        item,
        tissReason.sequence,
      );
      setCurrentGlosas(getCurrentItemGlosas(response.occurrences || [], item));
      setTissReasonSequence("");
    } catch (requestError) {
      setTissAddError(requestError.message || "Não foi possível adicionar a glosa TISS.");
    } finally {
      setIsAddingTissReason(false);
    }
  }

  function handleTotalItemDiscountChange(event) {
    const checked = event.target.checked;
    setError("");
    if (checked) {
      setQuantityInputs({ discounted: String(totalQuantity), released: "0" });
    } else {
      setQuantityInputs({
        discounted: isReleasedQuantityInput ? "0" : "",
        released: String(totalQuantity),
      });
    }
  }

  function handleQuantityChange(event) {
    const value = event.target.value;
    const quantity = Number(value);
    const minimum = isReleasedQuantityInput ? 0 : 0.0001;

    if (value && (quantity > totalQuantity || quantity < minimum)) {
      setQuantityInputs((current) => ({
        ...current,
        [isReleasedQuantityInput ? "released" : "discounted"]: "",
        [isReleasedQuantityInput ? "discounted" : "released"]: isReleasedQuantityInput
          ? ""
          : String(totalQuantity),
      }));
      setError(
        isReleasedQuantityInput
          ? "A quantidade liberada deve estar entre zero e a quantidade apresentada."
          : "A quantidade glosada deve ser maior que zero e não pode ultrapassar a quantidade apresentada.",
      );
      return;
    }

    setError("");
    setQuantityInputs((current) => ({
      ...current,
      [isReleasedQuantityInput ? "released" : "discounted"]: value,
      [isReleasedQuantityInput ? "discounted" : "released"]: value
        ? String(Math.max(0, totalQuantity - quantity))
        : isReleasedQuantityInput
          ? ""
          : String(totalQuantity),
    }));
  }

  return (
    <DiscountDialog
      title="Glosa Item"
      variant="item"
      onClose={onClose}
      onConfirm={() =>
        onConfirm({
          reason: selectedReason.id,
          reasonDescription: selectedReason.description,
          notes: notes.trim(),
          discountedQuantity: currentDiscountedQuantity,
        })
      }
      confirmDisabled={!canConfirm || isSaving}
      confirmLabel={isSaving ? "Aplicando..." : "Confirmar Glosa Item"}
    >
      <DiscountReasonFields
        reason={selectedReason?.id || ""}
        notes={notes}
        reasons={reasons}
        onReasonChange={setReason}
        onNotesChange={setNotes}
        loadError={loadError}
        requiresOpinion={requiresOpinion}
        notesLabel="Justificativa"
        notesPlaceholder="Informe a justificativa da glosa do item"
        showTissReasonPicker
        tissReasons={tissReasons}
        tissReasonSequence={tissReasonSequence}
        onTissReasonChange={setTissReasonSequence}
        tissReasonsLoading={tissReasonsLoading}
        tissReasonsLoadError={tissReasonsLoadError}
        tissReasonFallback={selectedTissReason}
        tissReasonRequired={false}
        disabledTissCodes={activeTissCodes}
        onAddTissReason={handleAddTissReason}
        isAddingTissReason={isAddingTissReason}
        tissPickerContent={
          <CurrentGlosasList
            glosas={currentGlosas}
            loading={currentGlosasLoading}
            error={currentGlosasError}
          />
        }
      />

      {tissAddError && (
        <p className="discount-dialog__error" role="alert">
          {tissAddError}
        </p>
      )}

      <div
        className={`item-discount-values${showAuditValues ? "" : " item-discount-values--quantities-only"}`}
      >
        <ReadOnlyField label="Quantidade apresentada" value={String(totalQuantity)} />
        {showAuditValues && (
          <ReadOnlyField label="Valor total item" value={formatCurrency(totalValue)} />
        )}
      </div>

      <div
        className={`item-discount-entry-values${showAuditValues ? "" : " item-discount-entry-values--quantities-only"}`}
      >
        {isReleasedQuantityInput ? (
          <ReadOnlyField label="Quantidade glosada" value={String(currentDiscountedQuantity)} />
        ) : (
          <QuantityInputField
            label="Quantidade glosada"
            min="0.0001"
            max={totalQuantity}
            value={quantityInputs.discounted}
            onChange={handleQuantityChange}
            step="0.0001"
            readOnly={isTotalItemDiscount}
          />
        )}

        {showAuditValues && (
          <ReadOnlyField label="Valor glosa total" value={formatCurrency(discountValue)} />
        )}
        <label className="item-discount-checkbox">
          <input
            type="checkbox"
            checked={isTotalItemDiscount}
            onChange={handleTotalItemDiscountChange}
          />
          <span>Glosar o item por completo</span>
        </label>
      </div>

      <div
        className={`item-discount-values${showAuditValues ? "" : " item-discount-values--quantities-only"}`}
      >
        {isReleasedQuantityInput ? (
          <QuantityInputField
            label="Quantidade liberada"
            min="0"
            max={totalQuantity}
            value={quantityInputs.released}
            onChange={handleQuantityChange}
            step="0.0001"
            readOnly={isTotalItemDiscount}
          />
        ) : (
          <ReadOnlyField
            label="Quantidade liberada"
            value={String(Math.max(0, authorizedQuantity))}
          />
        )}
        {showAuditValues && (
          <ReadOnlyField label="Valor final" value={formatCurrency(Math.max(0, finalValue))} />
        )}
      </div>

      {(submitError || error) && (
        <p className="discount-dialog__error" role="alert">
          {submitError || error}
        </p>
      )}
      {isSaving && <p role="status">Aplicando glosa no Tasy...</p>}
    </DiscountDialog>
  );
}

function CurrentGlosasList({ glosas, loading, error }) {
  return (
    <section className="item-discount-current-glosas" aria-label="Glosas atuais do item">
      <strong>Glosas atuais do item</strong>
      {loading ? (
        <p role="status">Carregando glosas...</p>
      ) : error ? (
        <p className="discount-dialog__error" role="alert">
          {error}
        </p>
      ) : glosas.length === 0 ? (
        <p>Nenhuma glosa cadastrada para este item.</p>
      ) : (
        <div className="item-discount-current-glosas__table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Situação</th>
                <th scope="col">Código</th>
                <th scope="col">Glosa/ocorrência</th>
              </tr>
            </thead>
            <tbody>
              {glosas.map((glosa) => (
                <tr key={glosa.id} className={glosa.active ? "" : "is-inactive"}>
                  <td>
                    <span className="item-discount-current-glosas__status">
                      {glosa.active ? "Ativa" : "Inativa"}
                    </span>
                  </td>
                  <td>{glosa.code || "—"}</td>
                  <td>{glosa.description || "Sem descrição"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function getCurrentItemGlosas(occurrences, item) {
  const itemContext = [
    ["procedureAccountId", "procedureAccountId"],
    ["materialAccountId", "materialAccountId"],
    ["procedureParticipantId", "procedureParticipantId"],
  ];
  const matchingGlosas = occurrences.filter(
    (occurrence) =>
      String(occurrence.type || "")
        .trim()
        .toLowerCase() === "glosa" &&
      itemContext.every(
        ([occurrenceKey, itemKey]) =>
          String(occurrence[occurrenceKey] || "") === String(item[itemKey] || ""),
      ),
  );

  const uniqueGlosas = new Map();
  matchingGlosas.forEach((occurrence, index) => {
    const code = String(occurrence.code || "")
      .trim()
      .toUpperCase();
    const key = code ? `code:${code}` : `id:${occurrence.id || index}`;
    const current = uniqueGlosas.get(key);
    if (!current || (!current.active && occurrence.active)) {
      uniqueGlosas.set(key, occurrence);
    }
  });

  return [...uniqueGlosas.values()];
}

function QuantityInputField({ label, min, max, value, onChange, step = "1", readOnly = false }) {
  return (
    <label>
      <span>{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={onChange}
        readOnly={readOnly}
      />
    </label>
  );
}

function ReadOnlyField({ label, value }) {
  return (
    <label>
      <span>{label}</span>
      <input value={value} readOnly />
    </label>
  );
}

export default ItemDiscountDialog;
