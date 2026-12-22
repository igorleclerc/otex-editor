import { invoke, isTauri } from '@tauri-apps/api/core'

export interface RecentDocument {
  path: string
  name: string
  folder: string
  template: string | null
  /** Dernière ouverture, en millisecondes depuis 1970. */
  opened: number
  /** Dernière modification, ou `null` si le fichier n'est plus là. */
  modified: number | null
}

/** Les derniers documents ouverts. Une liste qui ne se lit pas n'empêche pas d'écrire. */
class RecentState {
  documents = $state.raw<RecentDocument[]>([])

  load = async () => {
    if (!isTauri()) return
    try {
      this.documents = (await invoke<RecentDocument[] | null>('list_recent')) ?? []
    } catch (error) {
      console.error(error)
    }
  }

  async note(path: string, template: string | null) {
    try {
      await invoke('note_recent', { path, template })
    } catch (error) {
      console.error(error)
    }
  }

  async forget(path: string) {
    try {
      await invoke('forget_recent', { path })
      await this.load()
    } catch (error) {
      console.error(error)
    }
  }
}

export const recent = new RecentState()
