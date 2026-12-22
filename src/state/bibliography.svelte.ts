import { tick } from 'svelte'
import { editor } from '../editor/editor.svelte'
import { addSource, cite, deleteSources } from '../editor/citation'
import { isBlank, suggestKey, type Source } from '../editor/sources'

/** La fenêtre « Bibliographie ». */
class BibliographyState {
  isOpen = $state(false)
  selected = $state<string | null>(null)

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
