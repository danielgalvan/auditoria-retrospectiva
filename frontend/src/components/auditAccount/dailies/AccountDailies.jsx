import AccountProcedures from "../procedures/AccountProcedures";

function AccountDailies({ audit, items }) {
  return <AccountProcedures audit={audit} items={items} variant="dailies" />;
}

export default AccountDailies;
