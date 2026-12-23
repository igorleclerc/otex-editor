/** Le vide qui amène la suite du texte en haut de la feuille suivante. `columns` pour une ligne de tableau. */
export function createSpacer({ inline, columns }: { inline: boolean; columns?: number }) {
  const spacer = document.createElement(columns ? 'tr' : inline ? 'span' : 'div')
  if (columns) spacer.append(Object.assign(document.createElement('td'), { colSpan: columns }))
  spacer.className = 'page-spacer'
  spacer.dataset.inline = String(inline)
  return spacer
}
