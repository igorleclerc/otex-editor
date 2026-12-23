import { invoke, isTauri } from '@tauri-apps/api/core'
import type { Language } from '../i18n/translate'
import { dialog } from './dialog.svelte'
import { messageOf } from './error'

/** Le correcteur orthographique, qui travaille hors de l'interface, et les mots ajoutés par l'utilisateur. */
class Spelling {
  words = $state.raw<string[]>([])

  constructor() {
    if (isTauri()) void invoke<string[]>('list_words').then((words) => (this.words = words))
  }

  check = async (words: string[], language: Language) =>
    isTauri() ? invoke<string[]>('check_words', { words, language }) : []

  suggest = async (word: string, language: Language) =>
    isTauri() ? invoke<string[]>('suggest_words', { word, language }) : []

  learn = (word: string) => this.#change('learn_word', word)
  forget = (word: string) => this.#change('forget_word', word)

  async #change(command: string, word: string) {
    try {
      this.words = await invoke<string[]>(command, { word })
    } catch (error) {
      await dialog.notify("Votre dictionnaire n'a pas été modifié", messageOf(error))
    }
  }
}

export const spelling = new Spelling()
