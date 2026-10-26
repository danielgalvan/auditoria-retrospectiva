const quantityFormatter = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 4 });

export function formatQuantity(value) {
  return quantityFormatter.format(Number(value) || 0);
}
