import { defineConfig } from 'vitepress';
import { withMermaid } from 'vitepress-plugin-mermaid';

// On GitHub Pages the workflow passes both, so a fork's site links to the fork.
const repo = process.env.SITE_REPOSITORY ?? 'hamurcuabi/vocus';
const base = process.env.SITE_BASE ?? '/';
const github = `https://github.com/${repo}`;

export default withMermaid(
  defineConfig({
    title: 'VoCus',
    description: 'App Store and Google Play reviews, turned into product decisions. Open source, runs on your own computer.',
    base,
    cleanUrls: true,
    lastUpdated: true,
    ignoreDeadLinks: 'localhostLinks',
    head: [['link', { rel: 'icon', type: 'image/svg+xml', href: `${base}icon.svg` }]],
    mermaid: { theme: 'neutral' },
    themeConfig: {
      logo: '/icon.svg',
      nav: [
        { text: 'Guide', link: '/guide/getting-started', activeMatch: '/guide/' },
        { text: 'How it is built', link: '/technical/architecture', activeMatch: '/technical/' },
        { text: 'Download', link: `${github}/releases/latest` },
      ],
      sidebar: [
        {
          text: 'Guide',
          items: [
            { text: 'Getting started', link: '/guide/getting-started' },
            { text: 'Connect an AI', link: '/guide/connect-ai' },
            { text: 'Reviews and reports', link: '/guide/reviews' },
            { text: 'Customer Lab', link: '/guide/customer-lab' },
            { text: 'Feature Lab', link: '/guide/feature-lab' },
            { text: 'Your data and privacy', link: '/guide/privacy' },
            { text: 'Common problems', link: '/guide/problems' },
          ],
        },
        {
          text: 'How it is built',
          items: [
            { text: 'Architecture', link: '/technical/architecture' },
            { text: 'From store to screen', link: '/technical/review-pipeline' },
            { text: 'AI layer', link: '/technical/ai' },
            { text: 'Data files', link: '/technical/data' },
            { text: 'Security', link: '/technical/security' },
            { text: 'Desktop app and npx', link: '/technical/packaging' },
            { text: 'Languages', link: '/technical/languages' },
            { text: 'HTTP API', link: '/technical/api' },
          ],
        },
      ],
      socialLinks: [{ icon: 'github', link: github }],
      search: { provider: 'local' },
      editLink: { pattern: `${github}/edit/main/site/:path`, text: 'Improve this page' },
      footer: { message: 'Released under the AGPL-3.0 license. Not affiliated with Apple or Google.' },
    },
  })
);
