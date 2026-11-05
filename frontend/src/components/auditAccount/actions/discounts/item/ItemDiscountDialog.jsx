import DiscountDialog from "../dialogs/DiscountDialog";
import CurrentGlosasList from "./CurrentGlosasList";
import DiscountReasonFields from "./DiscountReasonFields";
import ItemDiscountQuantityFields from "./ItemDiscountQuantityFields";
import useItemDiscountDialog from "./useItemDiscountDialog";

function ItemDiscountDialog({
  auditNumber,
  transactionId,
  item,
  onClose,
  onConfirm,
  isSaving = false,
  submitError = "",
}) {
  const {
    isHonorariaParticipant,
    showAuditValues,
    isReleasedQuantityInput,
    totalQuantity,
    selectedReason,
    notes,
    setNotes,
    reasons,
    loadError,
    requiresOpinion,
    motiveType,
    tissReasons,
    tissReasonSequence,
    setTissReasonSequence,
    tissReasonsLoading,
    tissReasonsLoadError,
    selectedTissReason,
    activeTissCodes,
    currentGlosas,
    advanceAuditContext,
    removeAdvanceAuditGlosa,
    currentGlosasLoading,
    currentGlosasError,
    isAddingTissReason,
    tissAddError,
    quantityInputs,
    isTotalItemDiscount,
    currentDiscountedQuantity,
    currentReleasedQuantity,
    totalValue,
    discountValue,
    finalValue,
    canConfirm,
    error,
    handleAddTissReason,
    handleTotalItemDiscountChange,
    handleQuantityChange,
    handleReasonChange,
  } = useItemDiscountDialog({ auditNumber, transactionId, item });
  return (
    <DiscountDialog
      title={isReleasedQuantityInput ? "Liberar Item" : "Glosar Item"}
      variant="item"
      onClose={onClose}
      onConfirm={() =>
        onConfirm({
          reason: selectedReason.id,
          reasonDescription: selectedReason.description,
          notes: notes.trim(),
          motiveType,
          discountedQuantity: currentDiscountedQuantity,
          releasedQuantity: currentReleasedQuantity,
          advanceAuditDecision: advanceAuditContext
            ? {
                sourceAnalysisNumber: advanceAuditContext.sourceAnalysisNumber,
                guideSequence: advanceAuditContext.guideSequence,
                guideItemSequence: advanceAuditContext.guideItemSequence,
                itemType: advanceAuditContext.itemType,
                authorizedQuantity: currentReleasedQuantity,
                notes: notes.trim(),
                glosaSequences: advanceAuditContext.glosas.map((glosa) => glosa.sequence),
              }
            : undefined,
        })
      }
      confirmDisabled={!canConfirm || isSaving}
      confirmLabel={
        isSaving ? (
          <span className="discount-dialog__spinner" role="status" aria-label="Salvando" />
        ) : (
          `Confirmar ${motiveType === "S" ? "liberação" : "glosa"}`
        )
      }
    >
      {advanceAuditContext &&
        String(advanceAuditContext.sourceAnalysisNumber) !== String(auditNumber) && (
          <p className="item-discount-advance-audit-notice" role="note">
            Esta autorização já foi realizada na análise {advanceAuditContext.sourceAnalysisNumber}
            {advanceAuditContext.userDisplayName
              ? ` pelo usuário ${advanceAuditContext.userDisplayName}`
              : ""}
            . As glosas foram carregadas; as alterações feitas aqui serão vinculadas à análise de
            cobrança atual.
          </p>
        )}
      <DiscountReasonFields
        reason={selectedReason?.id || ""}
        notes={notes}
        reasons={reasons}
        onReasonChange={handleReasonChange}
        onNotesChange={setNotes}
        loadError={loadError}
        requiresOpinion={requiresOpinion}
        motiveType={motiveType}
        notesLabel="Justificativa"
        notesPlaceholder={`Informe a justificativa da ${motiveType === "S" ? "liberação" : "glosa"} do item`}
        showTissReasonPicker={!isHonorariaParticipant || motiveType === "N"}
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
            onRemoveGlosa={advanceAuditContext ? removeAdvanceAuditGlosa : undefined}
          />
        }
      />

      {tissAddError && (
        <p className="discount-dialog__error" role="alert">
          {tissAddError}
        </p>
      )}

      {!isHonorariaParticipant && (
        <ItemDiscountQuantityFields
          showAuditValues={showAuditValues}
          isReleasedQuantityInput={isReleasedQuantityInput}
          totalQuantity={totalQuantity}
          totalValue={totalValue}
          currentDiscountedQuantity={currentDiscountedQuantity}
          currentReleasedQuantity={currentReleasedQuantity}
          discountValue={discountValue}
          finalValue={Math.max(0, finalValue)}
          quantityInputs={quantityInputs}
          isTotalItemDiscount={isTotalItemDiscount}
          onQuantityChange={handleQuantityChange}
          onTotalItemDiscountChange={handleTotalItemDiscountChange}
        />
      )}

      {(submitError || error) && (
        <p className="discount-dialog__error" role="alert">
          {submitError || error}
        </p>
      )}
    </DiscountDialog>
  );
}

export default ItemDiscountDialog;
