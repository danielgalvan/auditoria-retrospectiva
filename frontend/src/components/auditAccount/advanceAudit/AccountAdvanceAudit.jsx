import AccountDiscountedItems from "../discountedItems/AccountDiscountedItems";

function AccountAdvanceAudit({ items, isTotalDiscounted, onDiscountItem }) {
  return (
    <AccountDiscountedItems
      sectionLabel="Auditoria antecipada"
      items={items}
      isTotalDiscounted={isTotalDiscounted}
      onDiscountItem={onDiscountItem}
    />
  );
}

export default AccountAdvanceAudit;
