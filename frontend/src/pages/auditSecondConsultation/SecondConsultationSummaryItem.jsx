import { displayValue } from "../../utils/displayValue";

export default function SummaryItem({ label, value }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{displayValue(value)}</dd>
    </div>
  );
}
