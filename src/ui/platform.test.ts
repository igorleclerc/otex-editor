import { expect, test } from 'vitest'
import { keys } from './platform'

test('écrit les raccourcis comme sur Mac', () => {
  expect(keys('Ctrl+Maj+S', true)).toBe('⇧⌘S')
  expect(keys('Ctrl+Alt+F', true)).toBe('⌥⌘F')
  expect(keys('Zoom avant (Ctrl++)', true)).toBe('Zoom avant (⌘+)')
  expect(keys('Maj+F3', true)).toBe('⇧F3')
  expect(keys('Ctrl+H', true)).toBe('⇧⌘H')
  expect(keys('Rétablir (Ctrl+Y)', true)).toBe('Rétablir (⇧⌘Z)')
})

test('ne change rien ailleurs', () => {
  expect(keys('Ctrl+Maj+S', false)).toBe('Ctrl+Maj+S')
})
