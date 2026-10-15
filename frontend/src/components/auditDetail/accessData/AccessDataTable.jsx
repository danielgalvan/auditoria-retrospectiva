function AccessDataTable({ label, columns, rows, emptyMessage, getRowKey, tableClassName = "" }) {
  return (
    <div className="audit-access-data-table-wrap">
      {rows.length === 0 ? (
        <p className="audit-access-data-empty">{emptyMessage}</p>
      ) : (
        <table className={`audit-access-data-table ${tableClassName}`.trim()} aria-label={label}>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} scope="col">
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={getRowKey(row, index)}>
                {columns.map((column) => (
                  <td key={column.key} title={column.format(row[column.key])}>
                    {column.format(row[column.key])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default AccessDataTable;
