import { expect, test } from 'vitest'
import { ACCENTS, accentTokens, contrast, DEFAULT_ACCENT } from './accent'

test('garde les couleurs de la charte pour le bleu d’origine', () => {
  expect(accentTokens(DEFAULT_ACCENT)).toEqual({})
})

test('reste lisible dans les deux thèmes, quelle que soit la couleur', () => {
  for (const color of [...ACCENTS.slice(1).map(({ color }) => color), '#ffffff', '#000000', '#ffff00', '#00ff88', '#0000ff']) {
    const tokens = accentTokens(color)
    const pairs = [
      [tokens['--accent-light'], '#ffffff'],
      [tokens['--accent-light'], '#f3f3f3'],
      [tokens['--accent-light'], tokens['--accent-soft-light']],
      ['#1f1f1f', tokens['--accent-soft-light']],
      [tokens['--accent-dark'], '#2e2e2e'],
      [tokens['--accent-dark'], tokens['--accent-soft-dark']],
      [tokens['--accent-dark'], tokens['--on-accent-dark']],
      ['#e8e8e8', tokens['--accent-soft-dark']],
    ]
    for (const [text, background] of pairs) expect(contrast(text, background), `${color} : ${text} sur ${background}`).toBeGreaterThanOrEqual(4.5)
  }
})
