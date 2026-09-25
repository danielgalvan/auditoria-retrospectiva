function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function HighlightedQuery({ query, parameters }) {
  const values = Object.values(parameters || {})
    .filter((value) => value !== null && value !== undefined)
    .map(String)
    .filter(Boolean);

  if (values.length === 0) {
    return <pre>{query}</pre>;
  }

  const matcher = new RegExp(`(${values.map(escapeRegExp).join("|")})`, "g");

  return (
    <pre>
      {query
        .split(matcher)
        .map((part, index) => (values.includes(part) ? <strong key={index}>{part}</strong> : part))}
    </pre>
  );
}

export default HighlightedQuery;
