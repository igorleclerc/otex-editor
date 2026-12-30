import { selectAll } from 'prosemirror-commands'
import type { Command } from 'prosemirror-state'
import { hasPageNumbers, togglePageNumbers } from '../editor/bands'
import {
  clearFormatting,
  insertBlankPage,
  insertPageBreak,
  setAlign,
  setDocumentAttr,
  setStyle,
  toggleList,
  type BlockStyle,
  type ListKind,
} from '../editor/commands'
import { insertContents } from '../editor/contents'
import { editor } from '../editor/editor.svelte'
import { insertFootnote, nextFootnote } from '../editor/footnote'
import { removeLink } from '../editor/link'
import type { Align, MarkName } from '../editor/schema'
import type { Mistake } from '../editor/spelling'
import {
  addColumnAfter,
  addColumnBefore,
  addRowAfter,
  addRowBefore,
  deleteTable,
  insertTable,
  removeColumns,
  removeRows,
} from '../editor/table'
import { locale, t } from '../i18n/index.svelte'
import type { Language } from '../i18n/translate'
import { bandsDialog } from '../state/bands.svelte'
import { bibliography } from '../state/bibliography.svelte'
import { commandSearch } from '../state/command-search.svelte'
import { crossReference } from '../state/cross-reference.svelte'
import { dialog } from '../state/dialog.svelte'
import { session } from '../state/document.svelte'
import { news } from '../state/news.svelte'
import { pdf } from '../state/pdf.svelte'
import { print } from '../state/print.svelte'
import { searchPanel } from '../state/search.svelte'
import { openSettings, SECTIONS } from './settings/view.svelte'
import { settings } from '../state/settings.svelte'
import { spelling } from '../state/spelling.svelte'
import { templates } from '../state/templates.svelte'
import { titlePageWizard } from '../state/title-page.svelte'
import { ui } from '../state/ui.svelte'
import { zoom } from '../state/zoom.svelte'

export interface MenuItem {
  label: string
  /** Un mot du document, à montrer tel quel. */
  isWord?: boolean
  shortcut?: string
  action: () => void
  /** Absent si la commande est toujours possible. */
  enabled?: () => boolean
  /** Pour ce qui s'allume et s'éteint. */
  checked?: () => boolean
}
export type MenuEntry = MenuItem | 'separator'

/** Une commande du document, grisée quand elle n'aurait aucun effet. */
const run = (command: Command) => ({ action: () => editor.run(command), enabled: () => editor.can(command) })
const mark = (label: string, name: MarkName, shortcut?: string): MenuItem => ({
  label,
  shortcut,
  action: () => editor.toggleMark(name),
  checked: () => editor.hasMark(name),
})
const style = (label: string, id: BlockStyle): MenuItem => ({
  label,
  action: () => editor.run(setStyle(id)),
  checked: () => editor.style === id,
})
const list = (label: string, kind: ListKind): MenuItem => ({
  label,
  action: () => editor.run(toggleList(kind)),
  checked: () => editor.list === kind,
})
const align = (label: string, value: Align): MenuItem => ({
  label,
  ...run(setAlign(value)),
  checked: () => editor.align === value,
})

const language = (label: string, value: Language): MenuItem => ({
  label,
  action: () => editor.run(setDocumentAttr('language', value)),
  checked: () => editor.language === value,
})

const clipboard: MenuItem[] = [
  { label: 'Couper', shortcut: 'Ctrl+X', action: editor.cut, enabled: () => editor.hasSelection },
  { label: 'Copier', shortcut: 'Ctrl+C', action: editor.copy, enabled: () => editor.hasSelection },
  { label: 'Coller', shortcut: 'Ctrl+V', action: editor.paste },
  { label: 'Coller sans mise en forme', shortcut: 'Ctrl+Maj+V', action: editor.pastePlain },
]
const link: MenuItem = { label: 'Lien…', shortcut: 'Ctrl+Maj+K', action: editor.editLink }
const reference: MenuItem = { label: 'Renvoi…', action: crossReference.open }
const footnote: MenuItem = { label: 'Note de bas de page', shortcut: 'Ctrl+Alt+F', action: () => editor.run(insertFootnote) }

export const menus: { label: string; items: MenuEntry[]; /** Ses commandes agissent sur la page : l'aperçu lui rend sa place. */ onPage?: boolean }[] = [
  {
    label: 'Fichier',
    items: [
      { label: 'Accueil', action: () => session.showHome() },
      { label: 'Nouveau', shortcut: 'Ctrl+N', action: session.create },
      { label: "Nouveau d'après un modèle…", action: () => session.showHome('templates') },
      { label: 'Ouvrir…', shortcut: 'Ctrl+O', action: session.open },
      'separator',
      { label: 'Enregistrer', shortcut: 'Ctrl+S', action: session.save },
      { label: 'Enregistrer sous…', shortcut: 'Ctrl+Maj+S', action: session.saveAs },
      { label: 'Enregistrer comme modèle…', action: templates.openDialog },
      { label: 'Exporter en PDF…', action: pdf.export },
      { label: 'Imprimer…', shortcut: 'Ctrl+P', action: print.open },
      'separator',
      { label: 'Réglages…', shortcut: 'Ctrl+,', action: settings.open },
      { label: 'Quitter', action: session.close },
    ],
  },
  {
    label: 'Édition##menu',
    onPage: true,
    items: [
      { label: 'Annuler##undo', shortcut: 'Ctrl+Z', action: editor.undo, enabled: () => editor.canUndo },
      { label: 'Rétablir', shortcut: 'Ctrl+Y', action: editor.redo, enabled: () => editor.canRedo },
      'separator',
      ...clipboard,
      { label: 'Tout sélectionner', shortcut: 'Ctrl+A', action: () => editor.run(selectAll) },
      'separator',
      { label: 'Rechercher…', shortcut: 'Ctrl+F', action: searchPanel.find },
      { label: 'Remplacer…', shortcut: 'Ctrl+H', action: searchPanel.replace },
      'separator',
      {
        label: "Vérifier l'orthographe",
        action: () => settings.set({ spelling: !settings.spelling }),
        checked: () => settings.spelling,
      },
    ],
  },
  {
    label: 'Affichage',
    items: [
      { label: 'Document', action: ui.closePreview, checked: () => !ui.previewOpen },
      { label: 'Aperçu PDF', action: ui.openPreview, checked: () => ui.previewOpen },
      'separator',
      { label: 'Plan du document', action: () => (ui.outlineOpen = !ui.outlineOpen), checked: () => ui.outlineOpen },
      { label: 'Propriétés', action: () => (ui.sidePanelOpen = !ui.sidePanelOpen), checked: () => ui.sidePanelOpen },
      { label: "Barre d'état", action: () => (ui.statusBarOpen = !ui.statusBarOpen), checked: () => ui.statusBarOpen },
      'separator',
      { label: 'Zoom avant', shortcut: 'Ctrl++', action: zoom.in, enabled: () => zoom.canZoomIn },
      { label: 'Zoom arrière', shortcut: 'Ctrl+-', action: zoom.out, enabled: () => zoom.canZoomOut },
      { label: 'Taille réelle', shortcut: 'Ctrl+0', action: zoom.reset },
      { label: 'Pleine page', action: zoom.fitPage },
      { label: 'Largeur de page', action: zoom.fitWidth },
      'separator',
      { label: 'Thème clair', action: () => settings.set({ theme: 'light' }), checked: () => !settings.isDark },
      { label: 'Thème sombre', action: () => settings.set({ theme: 'dark' }), checked: () => settings.isDark },
    ],
  },
  {
    label: 'Insertion',
    onPage: true,
    items: [
      { label: 'Page de garde…', action: titlePageWizard.open },
      { label: 'Page blanche', action: () => editor.run(insertBlankPage) },
      { label: 'Saut de page', shortcut: 'Ctrl+Entrée', action: () => editor.run(insertPageBreak) },
      'separator',
      { label: 'Image…', action: editor.insertImages },
      { label: 'Tableau', action: () => editor.run(insertTable(3, 3)) },
      { label: 'Équation…', action: editor.insertEquation },
      'separator',
      link,
      reference,
      footnote,
      'separator',
      { label: 'Table des matières', action: () => editor.run(insertContents('headings')) },
      { label: 'Table des figures', action: () => editor.run(insertContents('figures')) },
      { label: 'Table des tableaux', action: () => editor.run(insertContents('tables')) },
    ],
  },
  {
    label: 'Format',
    onPage: true,
    items: [
      mark('Gras', 'strong', 'Ctrl+B'),
      mark('Italique', 'em', 'Ctrl+I'),
      mark('Souligné', 'underline', 'Ctrl+U'),
      mark('Exposant', 'superscript'),
      mark('Indice', 'subscript'),
      mark('Petites capitales', 'small_caps'),
      { label: 'Effacer la mise en forme', ...run(clearFormatting) },
      'separator',
      style('Normal', 'normal'),
      style('Titre 1', 'heading1'),
      style('Titre 2', 'heading2'),
      style('Titre 3', 'heading3'),
      style('Citation##quote', 'quote'),
      'separator',
      list('Liste à puces', 'bullet_list'),
      list('Liste numérotée', 'ordered_list'),
      'separator',
      align('Aligner à gauche', 'left'),
      align('Centrer', 'center'),
      align('Justifier', 'justify'),
      'separator',
      { label: 'Format et marges de la page', action: () => ui.showRibbonTab('layout') },
      language('Document en français', 'fr'),
      language('Document en anglais', 'en'),
      'separator',
      { label: 'En-tête et pied de page…', action: bandsDialog.open },
      {
        label: 'Numéros de page',
        action: () => editor.run(setDocumentAttr('bands', togglePageNumbers(editor.settings.bands))),
        checked: () => hasPageNumbers(editor.settings.bands),
      },
    ],
  },
  {
    label: 'Références',
    onPage: true,
    items: [
      { label: 'Citer ou gérer les sources…', action: () => bibliography.open() },
      { label: 'Ajouter une source…', action: bibliography.openNew },
      { label: 'Ajouter par DOI ou ISBN…', action: bibliography.openLookup },
      { label: 'Importer des sources (.bib, Zotero)…', action: bibliography.import },
      'separator',
      reference,
      footnote,
      { label: 'Note suivante', ...run(nextFootnote) },
    ],
  },
  {
    label: 'Outils',
    items: [
      { label: 'Rechercher une commande', shortcut: 'Ctrl+K', action: commandSearch.open },
      { label: 'Statistiques du document…', action: showStatistics },
    ],
  },
  {
    label: 'Aide',
    items: [
      { label: 'Visite guidée', action: () => session.createFrom('tour') },
      { label: 'Raccourcis clavier…', action: showShortcuts },
      { label: 'Nouveautés…', action: news.open },
      'separator',
      { label: "À propos d'OTex Editor…", action: () => openSettings('about') },
    ],
  },
]

/** Toutes les commandes des menus, une seule fois chacune, puis les rubriques des réglages. */
export const commands = menus
  .flatMap(({ label: menu, items, onPage }) =>
    items.filter((item) => item !== 'separator').map((item) => ({ ...item, menu, onPage })),
  )
  .concat(SECTIONS.filter(({ id }) => id !== 'about').map(({ id, label }) => ({ label, menu: 'Réglages', onPage: undefined, action: () => openSettings(id) })))
  .filter(({ label }, i, all) => all.findIndex((other) => other.label === label) === i)

/** Ce que le clic droit propose pour un mot mal écrit. `null` tant que les suggestions sont cherchées. */
export function spellingItems(mistake: Mistake, suggestions: string[] | null): MenuEntry[] {
  const words: MenuItem[] = suggestions?.length
    ? suggestions.map((word) => ({ label: word, isWord: true, action: () => editor.correct(mistake, word) }))
    : [{ label: suggestions ? 'Aucune suggestion' : 'Recherche de suggestions…', action: () => {}, enabled: () => false }]
  return [...words, 'separator', { label: 'Ajouter au dictionnaire', action: () => spelling.learn(mistake.text) }, 'separator']
}

/** Le menu du clic droit : le presse-papiers, puis ce qu'on peut faire de l'élément où l'on a cliqué. */
export function contextItems(): MenuEntry[] {
  const groups: MenuItem[][] = [clipboard]
  const { link: current } = editor
  if (current) {
    groups.push([
      { label: 'Ouvrir le lien', action: () => editor.openLink(current.href) },
      { label: 'Modifier le lien…', action: editor.editLink },
      { label: 'Retirer le lien', action: () => editor.run(removeLink) },
    ])
  }
  if (editor.figure) groups.push([{ label: "Remplacer l'image…", action: editor.replaceImage }])
  else if (editor.equation) groups.push([{ label: "Modifier l'équation…", action: editor.editEquation }])
  else if (editor.citation) {
    const [first] = editor.citation
    groups.push([{ label: 'Voir la source…', action: () => bibliography.open(first?.key) }])
  } else if (editor.crossReference) groups.push([{ label: 'Modifier le renvoi…', action: crossReference.open }])
  else if (editor.table?.cellAlign) {
    groups.push(
      [
        { label: 'Insérer une ligne au-dessus', action: () => editor.run(addRowBefore) },
        { label: 'Insérer une ligne en dessous', action: () => editor.run(addRowAfter) },
        { label: 'Insérer une colonne à gauche', action: () => editor.run(addColumnBefore) },
        { label: 'Insérer une colonne à droite', action: () => editor.run(addColumnAfter) },
      ],
      [
        { label: 'Supprimer la ligne', action: () => editor.run(removeRows) },
        { label: 'Supprimer la colonne', action: () => editor.run(removeColumns) },
        { label: 'Supprimer le tableau', action: () => editor.run(deleteTable) },
      ],
    )
  } else if (!current) groups.push([link, reference, footnote])
  return groups.flatMap((group, i) => (i ? ['separator' as const, ...group] : group))
}

async function showStatistics() {
  const count = new Intl.NumberFormat(locale())
  const { words, characters, figures, tables, equations, footnotes } = editor.statistics
  await dialog.notify('Statistiques du document', '', [
    ['Pages', count.format(editor.layout.pages)],
    ['Mots', count.format(words)],
    ['Caractères, espaces compris', count.format(characters)],
    ['Images', count.format(figures)],
    ['Tableaux', count.format(tables)],
    ['Équations', count.format(equations)],
    ['Notes de bas de page', count.format(footnotes)],
    ['Sources de la bibliographie', count.format(editor.sources.length)],
  ])
  editor.focus()
}

async function showShortcuts() {
  await dialog.notify('Raccourcis clavier', '', [
    ...commands.filter(({ shortcut }) => shortcut).map(({ label, shortcut }): [string, string] => [t(label).replace('…', ''), shortcut!]),
    ['Résultat suivant', 'F3'],
    ['Résultat précédent', 'Maj+F3'],
    ['Aller à la ligne sans changer de paragraphe', 'Maj+Entrée'],
    ['Ouvrir un lien', 'Ctrl+clic'],
  ], true)
  editor.focus()
}
