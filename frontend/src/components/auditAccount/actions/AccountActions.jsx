import "./AccountActions.css";

function AccountActions() {
  return (
    <div className="account-actions">
      <button type="button">Visualizar observações</button>
      <button type="button">Consultar autorização</button>
      <button type="button">Pesquisar protocolos</button>
      <button type="button">Atualizar</button>
      <button type="button" className="total-discount">Glosa total</button>
    </div>
  );
}

export default AccountActions;
