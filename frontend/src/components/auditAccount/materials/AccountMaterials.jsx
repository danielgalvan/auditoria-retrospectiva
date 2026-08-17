import AccountProcedures from "../procedures/AccountProcedures";

function AccountMaterials({ audit, items }) {
  return <AccountProcedures audit={audit} items={items} variant="materials" />;
}

export default AccountMaterials;
