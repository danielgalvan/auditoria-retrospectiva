import AccountProcedures from "../procedures/AccountProcedures";

function AccountMedications({ audit, items }) {
  return <AccountProcedures audit={audit} items={items} variant="medications" />;
}

export default AccountMedications;
