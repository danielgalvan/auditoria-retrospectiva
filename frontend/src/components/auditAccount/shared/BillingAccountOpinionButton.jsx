function BillingAccountOpinionButton({ accountNumber, onClick }) {
  const hasAccountReference = Boolean(String(accountNumber || "").trim());

  return (
    <button
      type="button"
      className="billing-item-info-alert"
      aria-label={`Parecer da conta ${accountNumber || ""}`}
      title="Visualizar parecer da conta"
      disabled={!onClick || !hasAccountReference}
      onClick={(event) => {
        event.stopPropagation();
        onClick?.(accountNumber);
      }}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
        <path d="M3 3.5h14v10H9l-4 3v-3H3z" />
        <path d="M6.5 7h7M6.5 10h5" />
      </svg>
    </button>
  );
}

export default BillingAccountOpinionButton;
