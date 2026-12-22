import { describe, expect, it } from 'vitest'
import { suggestName } from '../state/file-name'
import { hasPageNumbers } from './bands'
import { parseDocument, serializeDocument } from './file'
import { sampleDocument } from './sample'
import { schema } from './schema'

describe('fichiers .otex', () => {
  it('retrouve le document enregistré, avec ses polices et réglages', () => {
    const text = schema.text('un', [schema.marks.font_family.create({ font: 'tex-gyre-heros' }), schema.marks.strong.create()])
    const styled = schema.node('doc', { font: 'tex-gyre-termes', fontSize: 11, lineSpacing: 2 }, [
      schema.node('heading', { level: 3, numbered: false }, text),
      schema.node('page_break'),
      schema.node('paragraph', { align: 'center' }),
    ])
    for (const doc of [sampleDocument, styled]) {
      expect(parseDocument(serializeDocument(doc)).eq(doc)).toBe(true)
    }
  })

  it('refuse un fichier illisible avec un message clair', () => {
    const file = (value: object) => JSON.stringify({ format: 'otex', version: 1, ...value })
    expect(() => parseDocument('\\documentclass{article}')).toThrow("n'est pas un document OTex")
    expect(() => parseDocument('null')).toThrow("n'est pas un document OTex")
    expect(() => parseDocument(file({ version: 99 }))).toThrow('plus récente')
    expect(() => parseDocument(file({}))).toThrow('abîmé')
    expect(() => parseDocument(file({ document: { type: 'paragraph' } }))).toThrow('abîmé')
    expect(() => parseDocument(file({ document: { type: 'doc', content: [] } }))).toThrow('abîmé')
    expect(() =>
      parseDocument(file({ document: { type: 'doc', attrs: { font: 'x' }, content: [{ type: 'paragraph' }] } })),
    ).toThrow('abîmé')
  })

  it('garde le réglage des numéros de page des anciens fichiers', () => {
    const old = (pageNumbers: boolean) =>
      JSON.stringify({ format: 'otex', version: 11, document: { type: 'doc', attrs: { pageNumbers }, content: [{ type: 'paragraph' }] } })
    expect(hasPageNumbers(parseDocument(old(false)).attrs.bands)).toBe(false)
    expect(hasPageNumbers(parseDocument(old(true)).attrs.bands)).toBe(true)
  })

  it('propose un nom de fichier valable sous Windows', () => {
    expect(suggestName('Étude : le cas A/B ?')).toBe('Étude le cas A B.otex')
    expect(suggestName('...')).toBe('Document.otex')
    expect(suggestName(undefined)).toBe('Document.otex')
  })
})
