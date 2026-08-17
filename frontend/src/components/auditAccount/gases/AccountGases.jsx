import AccountProcedures from "../procedures/AccountProcedures";

function AccountGases({ audit, items }) {
  return <AccountProcedures audit={audit} items={items} variant="gases" />;
}

export default AccountGases;
