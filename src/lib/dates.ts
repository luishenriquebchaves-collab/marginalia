/** Dia local no formato AAAA-MM-DD. O app pensa em dias, não em horas. */
export function dayKey(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
export function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export function addDays(key: string, n: number): string {
  const d = parseDay(key)
  d.setDate(d.getDate() + n)
  return dayKey(d)
}
export function daysBetween(a: string, b: string): number {
  return Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86_400_000)
}
/** Os 7 dias da semana, de segunda a domingo. */
export function weekOf(key: string): string[] {
  const monday = addDays(key, -((parseDay(key).getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}
export function describeDay(key: string, today = dayKey()): string {
  const n = daysBetween(today, key)
  if (n <= 0) return 'hoje'
  if (n === 1) return 'amanhã'
  const date = parseDay(key).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
  return n < 7 ? `em ${n} dias` : date
}
