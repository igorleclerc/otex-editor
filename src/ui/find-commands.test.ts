import { expect, test } from 'vitest'
import { findCommands } from './find-commands'

const items = [
  { label: 'Aperçu PDF', menu: 'Affichage' },
  { label: 'Exporter en PDF…', menu: 'Fichier' },
  { label: 'Équation…', menu: 'Insertion' },
  { label: "En-tête et pied de page…", menu: 'Format' },
  { label: 'Page blanche', menu: 'Insertion' },
]
const find = (text: string) => findCommands(items, text).map(({ label }) => label)

test('ignore les accents et les majuscules', () => {
  expect(find('equation')).toEqual(['Équation…'])
  expect(find('APERCU')).toEqual(['Aperçu PDF'])
})

test('place devant les commandes qui commencent par le texte', () => {
  expect(find('page')).toEqual(['Page blanche', 'En-tête et pied de page…'])
})

test('accepte les mots dans le désordre et le nom du menu', () => {
  expect(find('pdf exp')).toEqual(['Exporter en PDF…'])
  expect(find('insertion')).toEqual(['Équation…', 'Page blanche'])
  expect(find('zzz')).toEqual([])
})
