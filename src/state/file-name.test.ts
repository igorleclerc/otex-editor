import { describe, expect, it } from 'vitest'
import { suggestName } from './file-name'

describe('nom de fichier', () => {
  it('est valable sous Windows', () => {
    expect(suggestName('Étude : le cas A/B ?')).toBe('Étude le cas A B.tex')
    expect(suggestName('...')).toBe('Document.tex')
    expect(suggestName(undefined)).toBe('Document.tex')
  })
})
