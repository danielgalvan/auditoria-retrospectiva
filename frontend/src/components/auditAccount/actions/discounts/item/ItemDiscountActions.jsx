import { getReadOnlyAuditMessage } from "../../../../../utils/auditEditability";
import ItemDiscountHistory from "../history/ItemDiscountHistory";

function ItemDiscountActions({ item, onDiscountItem, isReadOnly, hideActions = false }) {
  const title = isReadOnly ? getReadOnlyAuditMessage() : undefined;
  return (
    <>
      {!hideActions && (
        <button
          type="button"
          className="item-discount-button"
          onClick={(event) => {
            event.stopPropagation();
            onDiscountItem(item);
          }}
          disabled={isReadOnly}
          title={title}
        >
          Glosar Item
        </button>
      )}
      {!hideActions && item.discountedItemQuantity > 0 && (
        <button
          type="button"
          className="item-discount-button item-discount-revert-button"
          onClick={(event) => {
            event.stopPropagation();
            onDiscountItem({ ...item, revertDiscount: true });
          }}
          disabled={isReadOnly}
          title={title}
        >
          Desfazer Glosa
        </button>
      )}
      <ItemDiscountHistory item={item} />
    </>
  );
}
export default ItemDiscountActions;
