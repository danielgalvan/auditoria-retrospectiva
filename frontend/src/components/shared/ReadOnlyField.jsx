function ReadOnlyField({ label, value }) {
  return (
    <label>
      <span>{label}</span>
      <input value={value} readOnly />
    </label>
  );
}

export default ReadOnlyField;
