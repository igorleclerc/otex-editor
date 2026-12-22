import { expect, test } from 'vitest'
import { keysOf, withKeys } from './platform'

test('sépare les touches', () => {
  expect(keysOf('Ctrl+Maj+S', false)).toEqual(['Ctrl', 'Maj', 'S'])
  expect(keysOf('Ctrl++', false)).toEqual(['Ctrl', '+'])
  expect(keysOf('Ctrl+-', false)).toEqual(['Ctrl', '-'])
  expect(keysOf('F3', false)).toEqual(['F3'])
})

test('emploie les touches du Mac, dans son ordre', () => {
  expect(keysOf('Ctrl+Maj+S', true)).toEqual(['⇧', '⌘', 'S'])
  expect(keysOf('Ctrl+Alt+F', true)).toEqual(['⌥', '⌘', 'F'])
  expect(keysOf('Ctrl+Entrée', true)).toEqual(['⌘', '↩'])
  expect(keysOf('Ctrl+H', true)).toEqual(['⇧', '⌘', 'H'])
  expect(keysOf('F3', true)).toEqual(['F3'])
})

test('réécrit les raccourcis dans un texte', () => {
  expect(withKeys('Zoom avant (Ctrl++)', true)).toBe('Zoom avant (⌘+)')
  expect(withKeys('Rétablir (Ctrl+Y)', true)).toBe('Rétablir (⇧⌘Z)')
  expect(withKeys('Gras (Ctrl+B)', false)).toBe('Gras (Ctrl+B)')
})
