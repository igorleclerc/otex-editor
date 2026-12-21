import { untrack } from 'svelte'
import { toggleMark } from 'prosemirror-commands'
import { redo, undo } from 'prosemirror-history'
import { EditorState, TextSelection, type Command } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'
import { activeAlign, activeList, activeStyle, isMarkActive } from './commands'
import { countWords, getOutline } from './outline'
import { plugins } from './plugins'
import { sampleDocument } from './sample'
import { schema, type MarkName } from './schema'

/**
 * Relie ProseMirror à l'interface. ProseMirror garde le document ; le ruban, le plan et
 * les panneaux lisent les valeurs dérivées et agissent par `run`.
 */
class Editor {
  #state = $state.raw(EditorState.create({ doc: sampleDocument, plugins }))
  #view: EditorView | null = null
  #doc = $derived(this.#state.doc)

  readonly outline = $derived(getOutline(this.#doc))
  readonly words = $derived(countWords(this.#doc))
  readonly style = $derived(activeStyle(this.#state))
  readonly list = $derived(activeList(this.#state))
  readonly align = $derived(activeAlign(this.#state))
  /** Le titre où se trouve le curseur : `null` hors d'un titre. */
  readonly heading = $derived.by(() => {
    const { parent } = this.#state.selection.$from
    return parent.type.name === 'heading' ? { numbered: parent.attrs.numbered as boolean } : null
  })
  /** Position du titre de la section courante, pour le plan. */
  readonly currentSection = $derived.by(() => {
    const { from } = this.#state.selection
    return this.outline.findLast((item) => item.pos <= from)?.pos
  })

  mount(place: HTMLElement) {
    const view = new EditorView(place, {
      // Sans `untrack`, chaque frappe recréerait la vue et ferait perdre le focus.
      state: untrack(() => this.#state),
      attributes: { 'aria-label': 'Document', 'aria-multiline': 'true', role: 'textbox', spellcheck: 'false' },
      dispatchTransaction: (tr) => {
        this.#state = view.state.apply(tr)
        view.updateState(this.#state)
      },
    })
    this.#view = view
    return () => {
      view.destroy()
      this.#view = null
    }
  }

  run(command: Command) {
    const view = this.#view
    if (!view) return
    command(view.state, view.dispatch, view)
    view.focus()
  }

  can(command: Command) {
    return command(this.#state)
  }

  hasMark(name: MarkName) {
    return isMarkActive(this.#state, name)
  }

  toggleMark = (name: MarkName) => this.run(toggleMark(schema.marks[name]))
  undo = () => this.run(undo)
  redo = () => this.run(redo)
  canUndo = $derived(undo(this.#state))
  canRedo = $derived(redo(this.#state))

  /** Place le curseur à la fin d'un titre et l'amène en haut de la zone de travail. */
  goTo(pos: number) {
    const view = this.#view
    const node = view?.state.doc.nodeAt(pos)
    if (!view || !node) return
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, pos + node.nodeSize - 1)))
    view.focus()
    const dom = view.nodeDOM(pos)
    if (dom instanceof HTMLElement) dom.scrollIntoView({ block: 'start' })
  }
}

export const editor = new Editor()
