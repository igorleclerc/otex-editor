import { defineConfig } from 'vitepress'

const repository = 'https://github.com/igorleclerc/otex-editor'

export default defineConfig({
  title: 'OTex Editor',
  description: 'A free LaTeX editor where you write on the page, without typing commands.',
  base: '/otex-editor/',
  cleanUrls: true,
  lastUpdated: true,
  head: [['link', { rel: 'icon', href: '/otex-editor/logo.png' }]],
  themeConfig: {
    logo: '/logo.png',
    search: { provider: 'local' },
    nav: [
      { text: 'Guide', link: '/install', activeMatch: '^/(?!contributing|$)' },
      { text: 'Contribute', link: '/contributing' },
      { text: 'Download', link: `${repository}/releases` },
    ],
    sidebar: [
      {
        text: 'Start',
        items: [
          { text: 'Install OTex', link: '/install' },
          { text: 'Your first document', link: '/first-document' },
        ],
      },
      {
        text: 'Write',
        items: [
          { text: 'Text and headings', link: '/text' },
          { text: 'Images and tables', link: '/images-and-tables' },
          { text: 'Equations', link: '/equations' },
          { text: 'Sources and citations', link: '/citations' },
          { text: 'Page and title page', link: '/page' },
        ],
      },
      {
        text: 'Files',
        items: [
          { text: 'Open an existing .tex', link: '/tex-files' },
          { text: 'Save and recover', link: '/saving' },
          { text: 'Create the PDF', link: '/pdf' },
        ],
      },
      {
        text: 'Reference',
        items: [
          { text: 'Settings', link: '/settings' },
          { text: 'Keyboard shortcuts', link: '/shortcuts' },
          { text: 'Contributing', link: '/contributing' },
        ],
      },
    ],
    socialLinks: [{ icon: 'github', link: repository }],
    editLink: { pattern: `${repository}/edit/main/docs/:path`, text: 'Suggest a change to this page' },
    footer: { message: 'Free software under the GNU GPL, version 3.', copyright: 'A project by @igorleclerc' },
  },
})
