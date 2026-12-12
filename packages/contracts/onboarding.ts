export const validEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
export const validToken = (value: string) => /^\d{6,10}$/.test(value);
export function familyInput(name:string, child:string, grade:number) {
  const p_name = name.trim(), p_child = child.trim();
  if (!p_name || !p_child || p_name.length > 100 || p_child.length > 80 ||
      !Number.isInteger(grade) || grade < 1 || grade > 8) return null;
  return {p_name, p_child, p_grade:grade};
}
