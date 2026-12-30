import type { DrawingName } from './Drawing.svelte'

export interface Highlight {
  drawing: DrawingName
  title: string
  text: string
  /** Le menu où se trouve la commande, puis son nom. */
  menu?: [string, string]
  shortcut?: string
}

/**
 * Les grandes nouveautés, montrées avec un dessin.
 * Dans la page « Nouveautés » du site, elles sont les premières lignes de leur version, dans le même ordre :
 * la fenêtre ne montre en liste que les lignes suivantes.
 */
export const HIGHLIGHTS: Record<string, Highlight[]> = {
  '0.2.0': [
    {
      drawing: 'print',
      title: 'Imprimer depuis OTex',
      text: "Choisissez les pages et le nombre de pages par feuille, vérifiez l'aperçu, puis imprimez.",
      menu: ['Fichier', 'Imprimer…'],
      shortcut: 'Ctrl+P',
    },
    {
      drawing: 'template',
      title: 'Vos propres modèles',
      text: "Gardez un document comme modèle, puis commencez le suivant depuis l'accueil, dans Modèles.",
      menu: ['Fichier', 'Enregistrer comme modèle…'],
    },
  ],
}
