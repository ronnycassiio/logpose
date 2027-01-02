function format(month: string, options: Intl.DateTimeFormatOptions) {
  const date = new Date(`${month.slice(0, 7)}-15T12:00:00`);
  return Number.isNaN(date.getTime()) ? month : date.toLocaleDateString("pt-BR", options).replace(".", "");
}
export const monthShort = (month: string) => format(month, { month: "short" });
export const monthName = (month: string) => format(month, { month: "long", year: "numeric" });
