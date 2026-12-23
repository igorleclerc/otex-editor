/** Sans accents ni majuscules : « equation » trouve « Équation… ». */
export const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[’‘]/g, "'")
    .toLowerCase()

/** Les commandes dont le nom ou le menu contient chaque mot cherché. Celles dont le nom commence ainsi passent devant. */
export function findCommands<Item extends { label: string; menu: string }>(items: Item[], text: string, nameOf = (label: string) => label): Item[] {
  const words = fold(text).split(/\s+/).filter(Boolean)
  const startsWord = (where: string, word: string) => where.split(/[\s'(.-]+/).some((part) => part.startsWith(word))
  const score = ({ label, menu }: Item) => {
    const name = fold(nameOf(label))
    if (name.startsWith(words.join(' '))) return 0
    if (words.every((word) => startsWord(name, word))) return 1
    if (words.every((word) => name.includes(word))) return 2
    return words.every((word) => startsWord(`${name} ${fold(nameOf(menu))}`, word)) ? 3 : Infinity
  }
  return items
    .map((item) => ({ item, rank: score(item) }))
    .filter(({ rank }) => rank < Infinity)
    .sort((a, b) => a.rank - b.rank)
    .map(({ item }) => item)
}
