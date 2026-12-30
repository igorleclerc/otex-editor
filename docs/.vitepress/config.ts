import { defineConfig, type DefaultTheme, type HeadConfig } from 'vitepress'

const repository = 'https://github.com/igorleclerc/otex-editor'
const site = 'https://otex-editor.org'

/** Chaque page existe sous le même nom dans les deux langues. */
const sections: { en: string; fr: string; pages: [name: string, en: string, fr: string][] }[] = [
  {
    en: 'Discover LaTeX',
    fr: 'Découvrir LaTeX',
    pages: [
      ['what-is-latex', 'What is LaTeX?', "Qu'est-ce que LaTeX ?"],
      ['who-uses-latex', 'Who uses it, and how?', "Qui l'utilise, et comment ?"],
      ['latex-editors', 'Choose a LaTeX editor', 'Choisir un éditeur LaTeX'],
      ['latex-without-code', 'LaTeX without code', 'LaTeX sans code'],
      ['offline-latex', 'LaTeX offline', 'LaTeX hors ligne'],
    ],
  },
  {
    en: 'Start with OTex',
    fr: 'Débuter avec OTex',
    pages: [
      ['install', 'Install OTex', 'Installer OTex'],
      ['first-document', 'Your first document', 'Votre premier document'],
    ],
  },
  {
    en: 'Write',
    fr: 'Écrire',
    pages: [
      ['text', 'Text and headings', 'Texte et titres'],
      ['images-and-tables', 'Images and tables', 'Images et tableaux'],
      ['equations', 'Equations', 'Équations'],
      ['citations', 'Sources and citations', 'Sources et citations'],
      ['page', 'Page and title page', 'Page et page de garde'],
    ],
  },
  {
    en: 'Files',
    fr: 'Fichiers',
    pages: [
      ['tex-files', 'Open an existing .tex', 'Ouvrir un .tex existant'],
      ['saving', 'Save and recover', 'Enregistrer et récupérer'],
      ['pdf', 'Create the PDF', 'Créer le PDF'],
    ],
  },
  {
    en: 'Reference',
    fr: 'Référence',
    pages: [
      ['settings', 'Settings', 'Réglages'],
      ['shortcuts', 'Keyboard shortcuts', 'Raccourcis clavier'],
    ],
  },
  {
    en: 'Project',
    fr: 'Projet',
    pages: [
      ['changelog', 'Changelog', 'Nouveautés'],
      ['roadmap', 'Roadmap', 'Feuille de route'],
      ['contributing', 'Contributing', 'Contribuer'],
      ['legal', 'Legal notice and privacy', 'Mentions légales et vie privée'],
    ],
  },
]

const sidebar = (language: 'en' | 'fr'): DefaultTheme.Sidebar =>
  sections.map((section) => ({
    text: section[language],
    items: section.pages.map(([name, en, fr]) => ({ text: { en, fr }[language], link: language === 'fr' ? `/fr/${name}` : `/${name}` })),
  }))

const ABOUT_LATEX = '(what-is-latex|who-uses-latex|latex-editors|latex-without-code|offline-latex)'
const ABOUT_PROJECT = `(changelog|roadmap|contributing|legal|${ABOUT_LATEX})`

/** Ce que l'accueil dit aux moteurs de recherche : le nom du site, et une application gratuite. */
const structuredData = (url: string, description: string) =>
  JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', name: 'OTex Editor', alternateName: 'OTex', url: `${site}/` },
      {
        '@type': 'SoftwareApplication',
        name: 'OTex Editor',
        description,
        url,
        inLanguage: ['en', 'fr'],
        image: `${site}/logo.png`,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'macOS, Windows',
        license: 'https://www.gnu.org/licenses/gpl-3.0.html',
        downloadUrl: `${repository}/releases`,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
      },
    ],
  })

export default defineConfig({
  title: 'OTex Editor',
  cleanUrls: true,
  sitemap: { hostname: site },
  // Google cherche une seule icône par site, d'après l'accueil. Garder ces adresses : il met des semaines à les relire.
  head: [
    ['link', { rel: 'icon', href: '/favicon.ico', sizes: '16x16 32x32 48x48 96x96' }],
    ['link', { rel: 'icon', type: 'image/png', sizes: '256x256', href: '/logo.png' }],
    ['link', { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }],
  ],
  // L'adresse de référence pour les moteurs de recherche, et l'aperçu montré quand on partage un lien.
  transformHead: ({ page, title, description }) => {
    if (page === '404.md') return
    const path = page.replace(/(index)?\.md$/, '')
    const url = `${site}/${path}`
    const pathInEnglish = path.replace(/^fr\//, '')
    const home: HeadConfig[] = /^(fr\/)?index\.md$/.test(page)
      ? [['script', { type: 'application/ld+json' }, structuredData(url, description)]]
      : []
    return [
      ...home,
      ['link', { rel: 'canonical', href: url }],
      ['link', { rel: 'alternate', hreflang: 'en', href: `${site}/${pathInEnglish}` }],
      ['link', { rel: 'alternate', hreflang: 'fr', href: `${site}/fr/${pathInEnglish}` }],
      ['link', { rel: 'alternate', hreflang: 'x-default', href: `${site}/${pathInEnglish}` }],
      ['meta', { property: 'og:type', content: 'website' }],
      ['meta', { property: 'og:site_name', content: 'OTex Editor' }],
      ['meta', { property: 'og:url', content: url }],
      ['meta', { property: 'og:title', content: title }],
      ['meta', { property: 'og:description', content: description }],
      ['meta', { property: 'og:image', content: `${site}/${page.startsWith('fr/') ? 'social-fr' : 'social'}.png` }],
      ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ]
  },
  locales: {
    root: {
      label: 'English',
      lang: 'en',
      description: 'A free LaTeX editor where you write on the page, without typing commands.',
      themeConfig: {
        nav: [
          { text: 'LaTeX', link: '/what-is-latex', activeMatch: `^/${ABOUT_LATEX}` },
          { text: 'Guide', link: '/install', activeMatch: `^/(?!fr/|${ABOUT_PROJECT}|$)` },
          { text: 'Changelog', link: '/changelog' },
          { text: 'Roadmap', link: '/roadmap' },
          { text: 'Download', link: `${repository}/releases` },
        ],
        sidebar: sidebar('en'),
        editLink: { pattern: `${repository}/edit/main/docs/:path`, text: 'Suggest a change to this page' },
        footer: { message: 'Free software under the GNU GPL, version 3.', copyright: 'A project by @igorleclerc · <a href="/legal">Legal notice and privacy</a>' },
      },
    },
    fr: {
      label: 'Français',
      lang: 'fr',
      description: 'Un éditeur LaTeX gratuit où l’on écrit sur la page, sans taper de commandes.',
      themeConfig: {
        nav: [
          { text: 'LaTeX', link: '/fr/what-is-latex', activeMatch: `^/fr/${ABOUT_LATEX}` },
          { text: 'Guide', link: '/fr/install', activeMatch: `^/fr/(?!${ABOUT_PROJECT}|$)` },
          { text: 'Nouveautés', link: '/fr/changelog' },
          { text: 'Feuille de route', link: '/fr/roadmap' },
          { text: 'Télécharger', link: `${repository}/releases` },
        ],
        sidebar: sidebar('fr'),
        editLink: { pattern: `${repository}/edit/main/docs/:path`, text: 'Proposer une modification de cette page' },
        footer: { message: 'Logiciel libre sous licence GNU GPL, version 3.', copyright: 'Un projet de @igorleclerc · <a href="/fr/legal">Mentions légales et vie privée</a>' },
        outline: { label: 'Sur cette page' },
        docFooter: { prev: 'Page précédente', next: 'Page suivante' },
        darkModeSwitchLabel: 'Apparence',
        lightModeSwitchTitle: 'Passer au thème clair',
        darkModeSwitchTitle: 'Passer au thème sombre',
        sidebarMenuLabel: 'Menu',
        returnToTopLabel: 'Revenir en haut',
        langMenuLabel: 'Changer de langue',
        skipToContentLabel: 'Aller au contenu',
        notFound: {
          title: 'Page introuvable',
          quote: "Cette page n'existe pas ou a changé d'adresse.",
          linkText: "Revenir à l'accueil",
          linkLabel: "Revenir à l'accueil",
        },
      },
    },
  },
  themeConfig: {
    logo: '/logo.png',
    socialLinks: [{ icon: 'github', link: repository }],
    search: {
      provider: 'local',
      options: {
        locales: {
          fr: {
            translations: {
              button: { buttonText: 'Rechercher', buttonAriaLabel: 'Rechercher' },
              modal: {
                displayDetails: 'Montrer les détails',
                resetButtonTitle: 'Effacer la recherche',
                backButtonTitle: 'Fermer la recherche',
                noResultsText: 'Aucun résultat pour',
                footer: { selectText: 'ouvrir', navigateText: 'choisir', closeText: 'fermer' },
              },
            },
          },
        },
      },
    },
  },
})
