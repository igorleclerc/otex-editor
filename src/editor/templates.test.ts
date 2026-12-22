import { describe, expect, it } from 'vitest'
import { parseDocument, serializeDocument } from './file'
import { toLatex } from './latex'
import { createDocument, FEATURED, SECTORS, TEMPLATES, templateOf, titlePageOf, type TemplateId } from './templates'

const ids = Object.keys(TEMPLATES) as TemplateId[]

describe('modèles', () => {
  it('créent des documents valables, qui s’enregistrent et se traduisent', () => {
    for (const id of ids) {
      const doc = createDocument(id)
      expect(() => doc.check(), id).not.toThrow()
      expect(parseDocument(serializeDocument(doc)).eq(doc), id).toBe(true)
      expect(() => toLatex(doc), id).not.toThrow()
    }
  })

  it('sont tous rangés dans un secteur, sous des noms différents', () => {
    expect(new Set(SECTORS.flatMap(([, templates]) => templates))).toEqual(new Set(ids))
    expect(new Set(ids.map((id) => templateOf(id).label)).size).toBe(ids.length)
  })

  it('ne se ressemblent pas : chaque page de garde a sa présentation ou sa couleur', () => {
    const looks = ids.flatMap((id) => {
      const page = titlePageOf(id)
      return page ? [`${page.layout} ${page.color}`] : []
    })
    expect(new Set(looks).size).toBe(looks.length)
    const featured = FEATURED.flatMap((id) => titlePageOf(id)?.layout ?? [])
    expect(new Set(featured).size).toBe(featured.length)
  })
})
