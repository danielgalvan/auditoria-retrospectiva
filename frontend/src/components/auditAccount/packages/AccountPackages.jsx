import AccountProcedures from "../procedures/AccountProcedures";

function AccountPackages({ audit, items }) {
  return <AccountProcedures audit={audit} items={items} variant="packages" />;
}

export default AccountPackages;
