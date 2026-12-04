export function haveSameSortCriteria(left, right) {
  return (
    left.length === right.length &&
    left.every(
      (criterion, index) =>
        criterion.columnId === right[index].columnId &&
        criterion.direction === right[index].direction,
    )
  );
}
