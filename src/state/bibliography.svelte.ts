import { t } from '../i18n/index.svelte'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { tick } from 'svelte'
import { editor } from '../editor/editor.svelte'
import { addSource, cite, deleteSources, setSources } from '../editor/citation'
import { findSame, isBlank, mergeSources, suggestKey, type Source } from '../editor/sources'
import { dialog } from './dialog.svelte'
import { messageOf } from './error'

/** La fenêtre « Bibliographie ». */
class BibliographyState {
  isOpen = $state(false)
  selected = $state<string | null>(null)
  /** La fenêtre s'ouvre pour chercher une source par son DOI ou son ISBN. */
  startsWithLookup = false

  /** Ouvre la fenêtre, sur une source si on en donne une. */
  open = (key?: string) => {
    this.selected = key ?? editor.sources[0]?.key ?? null
    editor.beginGroup()
    this.isOpen = true
  }

  add = () => {
    const blank = editor.sources.find(isBlank)
    const source: Source = { key: suggestKey({ key: '', type: 'book' }, editor.sources), type: 'book' }
    if (!blank) editor.runInGroup(addSource(source))
    this.selected = (blank ?? source).key
  }

  openNew = () => {
    this.open()
    this.add()
  }

  openLookup = () => {
    this.startsWithLookup = true
    this.open()
  }

  /** Cherche une source sur Internet et l'ajoute. Une source déjà là est seulement sélectionnée. */
  find = async (identifier: string): Promise<{ isKnown: boolean }> => {
    if (!isTauri()) throw new Error("La recherche n'est possible que dans l'application.")
    const found = await invoke<Source>('find_source', { identifier })
    const known = findSame(editor.sources, found)
    // La fenêtre a pu être fermée pendant la recherche.
    if (!this.isOpen) return { isKnown: !!known }
    const source = known ?? { ...found, key: suggestKey(found, editor.sources) }
    if (!known) editor.runInGroup(addSource(source))
    this.selected = source.key
    return { isKnown: !!known }
  }

  /** Ajoute les sources d'un fichier `.bib`, comme ceux qu'exporte Zotero. */
  import = async () => {
    if (!this.isOpen) this.open()
    if (!isTauri()) return dialog.notify('Fichiers', "Les fichiers ne sont accessibles que dans l'application.")
    try {
      const imported = await invoke<Source[] | null>('import_sources')
      if (!imported) return
      const before = editor.sources
      const merged = mergeSources(before, imported)
      const added = merged.length - before.length
      const known = imported.length - added
      if (added) {
        editor.runInGroup(setSources(merged))
        this.selected = merged[before.length].key
      }
      await dialog.notify(
        'Import terminé',
        [
          added ? t('{added} {added|source ajoutée|sources ajoutées}.', { added }) : t('Aucune nouvelle source dans ce fichier.'),
          known ? t('{known} {known|source déjà dans la bibliographie, laissée telle quelle|sources déjà dans la bibliographie, laissées telles quelles}.', { known }) : '',
        ]
          .filter(Boolean)
          .join(' '),
      )
    } catch (error) {
      await dialog.notify("Les sources n'ont pas été importées", messageOf(error))
    }
  }

  cite = () => {
    const key = this.selected
    if (key) this.close(() => editor.run(cite(key)))
  }

  /** Ferme la fenêtre, puis agit sur la page : elle ne peut pas reprendre le clavier avant. */
  close = (then: () => void = () => editor.focus()) => {
    const blanks = editor.sources.filter(isBlank).map(({ key }) => key)
    if (blanks.length) editor.runInGroup(deleteSources(blanks))
    this.isOpen = false
    void tick().then(then)
  }
}

export const bibliography = new BibliographyState()
