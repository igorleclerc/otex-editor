import { describe, expect, it, vi } from 'vitest'

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }))
vi.stubGlobal('document', { documentElement: { dataset: {} } })
const { readPreferences } = await import('./settings.svelte')

describe('réglages', () => {
  it('garde les valeurs connues et ignore les autres', () => {
    const defaults = readPreferences(null)
    expect(readPreferences('{"theme":"dark","icons":"inconnues","ailleurs":1}')).toEqual({ ...defaults, theme: 'dark' })
    for (const broken of ['{', 'null', '[]', '3']) expect(readPreferences(broken)).toEqual(defaults)
  })
})
