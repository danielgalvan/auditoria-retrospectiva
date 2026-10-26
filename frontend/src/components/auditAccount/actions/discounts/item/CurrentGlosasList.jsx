function CurrentGlosasList({ glosas, loading, error }) {
  return (
    <section className="item-discount-current-glosas" aria-label="Glosas atuais do item">
      <strong>Glosas atuais do item</strong>
      {loading ? (
        <p role="status">Carregando glosas...</p>
      ) : error ? (
        <p className="discount-dialog__error" role="alert">
          {error}
        </p>
      ) : glosas.length === 0 ? (
        <p>Nenhuma glosa cadastrada para este item.</p>
      ) : (
        <div className="item-discount-current-glosas__table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Situação</th>
                <th scope="col">Código</th>
                <th scope="col">Glosa/ocorrência</th>
              </tr>
            </thead>
            <tbody>
              {glosas.map((glosa) => (
                <tr key={glosa.id} className={glosa.active ? "" : "is-inactive"}>
                  <td>
                    <span className="item-discount-current-glosas__status">
                      {glosa.active ? "Ativa" : "Inativa"}
                    </span>
                  </td>
                  <td>{glosa.code || "—"}</td>
                  <td>{glosa.description || "Sem descrição"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default CurrentGlosasList;
