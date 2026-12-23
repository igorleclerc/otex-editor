import { language, locale, t } from '../../i18n/index.svelte'

const DAY = 24 * 60 * 60 * 1000

/** Nombre de nuits entre deux moments. */
function nightsBetween(before: Date, after: Date) {
  const midnight = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  return Math.round((midnight(after) - midnight(before)) / DAY)
}

/** « aujourd'hui », « hier », « 3 mars » ou « 3 mars 2025 ». */
function dayOf(time: number, now: number): { day: string; isDate: boolean } {
  const [date, today] = [new Date(time), new Date(now)]
  const nights = nightsBetween(date, today)
  if (nights <= 0) return { day: t("aujourd'hui"), isDate: false }
  if (nights === 1) return { day: t('hier'), isDate: false }
  const year = date.getFullYear() === today.getFullYear() ? undefined : 'numeric'
  const day = date.toLocaleDateString(locale(), { day: 'numeric', month: 'long', year })
  return { day: language() === 'fr' ? day.replace(/^1 /, '1er ') : day, isDate: true }
}

/** Dans une phrase : « hier » ou « le 3 mars ». */
export function dayName(time: number, now = Date.now()): string {
  const { day, isDate } = dayOf(time, now)
  return isDate ? t('le {day}', { day }) : day
}

/** « Aujourd'hui, 14:32 » ou « 3 mars, 14:32 ». */
export function dayAndTime(time: number, now = Date.now()): string {
  const { day } = dayOf(time, now)
  const hour = new Date(time).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })
  return `${day[0].toUpperCase()}${day.slice(1)}, ${hour}`
}
