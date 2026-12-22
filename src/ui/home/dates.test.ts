import { expect, it } from 'vitest'
import { dayAndTime, dayName } from './dates'

const at = (...parts: [number, number, number, number, number]) => new Date(...parts).getTime()

it('nomme les jours comme on les dit', () => {
  const now = at(2027, 2, 2, 0, 30)
  expect(dayName(at(2027, 2, 2, 0, 5), now)).toBe("aujourd'hui")
  expect(dayName(at(2027, 2, 1, 23, 50), now)).toBe('hier')
  expect(dayName(at(2027, 1, 1, 12, 0), now)).toBe('le 1er février')
  expect(dayName(at(2026, 11, 24, 12, 0), now)).toBe('le 24 décembre 2026')
  expect(dayAndTime(at(2027, 2, 1, 9, 5), now)).toBe('Hier, 09:05')
})
