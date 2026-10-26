import { getReadOnlyAuditMessage } from "../../../../../utils/auditEditability";
import { useInterfaceConfiguration } from "../../../../../contexts/interfaceConfiguration";
import ItemDiscountHistory from "../history/ItemDiscountHistory";

function ItemDiscountActions({
  item,
  onDiscountItem,
  isReadOnly,
  hideActions = false,
  hidePrimaryAction = false,
  forceGlossAction = false,
  revertActionLabel = "Desfazer Glosa",
  hideHistory = false,
  isBusy = false,
  canRevert: canRevertProp,
}) {
  const { discountQuantityInput = "released" } = useInterfaceConfiguration();
  const isReleaseAction = !forceGlossAction && discountQuantityInput === "released";
  const actionLabel = isReleaseAction ? "Liberar Item" : "Glosar Item";
  const readOnlyMessage = isReadOnly ? getReadOnlyAuditMessage() : "";
  const actionTitle = [actionLabel, readOnlyMessage].filter(Boolean).join(". ");
  const revertTitle = [revertActionLabel, readOnlyMessage].filter(Boolean).join(". ");
  const canRevert = canRevertProp ?? Number(item.discountedItemQuantity) > 0;
  return (
    <div className="billing-item-actions">
      {!hideActions && !hidePrimaryAction && (
        <button
          type="button"
          className={`item-discount-button${isReleaseAction ? "" : " item-discount-button--icon"}`}
          onClick={(event) => {
            event.stopPropagation();
            onDiscountItem(item);
          }}
          disabled={isReadOnly || isBusy}
          aria-label={actionLabel}
          title={actionTitle}
        >
          {isReleaseAction ? actionLabel : <ProhibitionIcon />}
        </button>
      )}
      {!hideActions && canRevert && (
        <button
          type="button"
          className="item-discount-button item-discount-revert-button item-discount-button--icon"
          onClick={(event) => {
            event.stopPropagation();
            onDiscountItem({ ...item, revertDiscount: true });
          }}
          disabled={isReadOnly || isBusy}
          aria-label={revertActionLabel}
          title={revertTitle}
        >
          <UndoIcon />
        </button>
      )}
      {!hideHistory && <ItemDiscountHistory item={item} />}
    </div>
  );
}

function ProhibitionIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.4" />
      <path d="m5.6 18.4 12.8-12.8" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function UndoIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
      <path
        d="M5 8h7a6 6 0 1 1-5.4 8.6M5 8l4-4M5 8l4 4"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default ItemDiscountActions;
