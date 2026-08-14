import AccountProcedures from "../procedures/AccountProcedures";

function AccountFees({ audit, items }) {
  return <AccountProcedures audit={audit} items={items} variant="fees" />;
}

export default AccountFees;
