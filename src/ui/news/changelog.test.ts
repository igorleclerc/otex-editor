import { expect, test } from 'vitest'
import english from '../../../docs/changelog.md?raw'
import french from '../../../docs/fr/changelog.md?raw'
import { readChangelog } from './changelog'
import { HIGHLIGHTS } from './highlights'

test('lit les versions, leurs sous-titres et leurs lignes', () => {
  const page = '---\noutline: 2\n---\n# Nouveautés\n- hors version\n## 0.2.0 (à venir)\n\n- Avec <kbd>Ctrl</kbd> <kbd>P</kbd> ou **Fichier**.\n\n## 0.1.0\n\nTexte.\n\n### Écrire\n\n- Un `.bib`, voir [ici](/x)'
  expect(readChangelog(page)).toEqual([
    {
      version: '0.2.0',
      groups: [
        {
          title: '',
          changes: [
            [
              { kind: 'plain', text: 'Avec ' },
              { kind: 'keys', text: 'Ctrl+P' },
              { kind: 'plain', text: ' ou ' },
              { kind: 'strong', text: 'Fichier' },
              { kind: 'plain', text: '.' },
            ],
          ],
        },
      ],
    },
    {
      version: '0.1.0',
      groups: [{ title: 'Écrire', changes: [[{ kind: 'plain', text: 'Un ' }, { kind: 'code', text: '.bib' }, { kind: 'plain', text: ', voir ici' }]] }],
    },
  ])
})

test('les deux langues ont les mêmes versions et autant de lignes', () => {
  const shape = (page: string) => readChangelog(page).map(({ version, groups }) => [version, ...groups.map(({ changes }) => changes.length)])
  expect(shape(french)).toEqual(shape(english))
  expect(shape(french).length).toBeGreaterThan(3)
})

test('chaque grande nouveauté a sa ligne dans sa version', () => {
  const releases = readChangelog(french)
  for (const [version, highlights] of Object.entries(HIGHLIGHTS)) {
    const changes = releases.find((release) => release.version === version)?.groups[0].changes ?? []
    expect(changes.length, version).toBeGreaterThanOrEqual(highlights.length)
  }
})
