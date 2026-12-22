const DAY = 24 * 60 * 60 * 1000

/** Nombre de nuits entre deux moments. */
function nightsBetween(before: Date, after: Date) {
  const midnight = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  return Math.round((midnight(after) - midnight(before)) / DAY)
}

/** « aujourd'hui », « hier », « le 3 mars » ou « le 3 mars 2025 ». */
export function dayName(time: number, now = Date.now()): string {
  const [date, today] = [new Date(time), new Date(now)]
  const nights = nightsBetween(date, today)
  if (nights <= 0) return "aujourd'hui"
  if (nights === 1) return 'hier'
  const year = date.getFullYear() === today.getFullYear() ? undefined : 'numeric'
  const day = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year })
  return `le ${day.replace(/^1 /, '1er ')}`
}

/** « Aujourd'hui, 14:32 » ou « 3 mars, 14:32 ». */
export function dayAndTime(time: number, now = Date.now()): string {
  const day = dayName(time, now).replace(/^le /, '')
  const hour = new Date(time).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return `${day[0].toUpperCase()}${day.slice(1)}, ${hour}`
}
