import { tick } from 'svelte'
import { editor } from '../editor/editor.svelte'
import { replaceAll, replaceMatch, selectMatch, setQuery } from '../editor/search'
import { ui } from './ui.svelte'

/** Le panneau « Rechercher et remplacer ». */
class SearchPanelState {
  isOpen = $state(false)
  /** Montre aussi le champ « Remplacer par ». */
  replacing = $state(false)
  text = $state('')
  replacement = $state('')
  matchCase = $state(false)
  wholeWord = $state(false)
  /** Change à chaque ouverture : le champ reprend alors le clavier. */
  opened = $state(0)

  /** Cherche le texte sélectionné, s'il y en a un, ou reprend la dernière recherche. */
  #open(replacing: boolean) {
    ui.closePreview()
    if (editor.selectedText) this.text = editor.selectedText
    this.replacing = replacing
    this.isOpen = true
    this.opened++
    this.update()
  }
  find = () => this.#open(false)
  replace = () => this.#open(true)

  /** Refait la recherche et montre le premier résultat à partir du curseur. */
  update = () => {
    const { text, matchCase, wholeWord } = this
    editor.search(setQuery({ text, matchCase, wholeWord }))
    editor.search(selectMatch(1, editor.selectionStart))
  }

  next = () => editor.search(selectMatch(1))
  previous = () => editor.search(selectMatch(-1))
  replaceOne = () => editor.search(replaceMatch(this.replacement))
  replaceAll = () => editor.search(replaceAll(this.replacement))

  close = () => {
    this.isOpen = false
    editor.run(setQuery(null), false)
    void tick().then(() => editor.focus())
  }
}

export const searchPanel = new SearchPanelState()
