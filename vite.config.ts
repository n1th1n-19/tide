import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv, type HtmlTagDescriptor, type Plugin } from 'vite';

const TITLE = 'Tide: a night beach that the waves play';
const DESCRIPTION =
  'Shells, driftwood and sea glass wash up on a beach at night, and the waves ring whatever they reach. Drag the moon to move the tide. Every sound is real.';

/** Where the site is served: SITE_URL if set, otherwise the production domain that Vercel gives each build. */
function siteAddress(mode: string): string | undefined {
  const env = loadEnv(mode, '.', ['SITE_URL', 'VERCEL_PROJECT_PRODUCTION_URL']);
  if (env.SITE_URL) return env.SITE_URL;
  return env.VERCEL_PROJECT_PRODUCTION_URL && `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
}

/** Tags and files for search engines and link previews. Some need the site's full address. */
function seo(address: string | undefined): Plugin {
  const site = address && new URL(address.endsWith('/') ? address : `${address}/`).href;
  const meta = (attrs: Record<string, string>): HtmlTagDescriptor => ({ tag: 'meta', attrs, injectTo: 'head' });
  return {
    name: 'seo',
    transformIndexHtml() {
      const tags = [
        meta({ name: 'description', content: DESCRIPTION }),
        meta({ property: 'og:type', content: 'website' }),
        meta({ property: 'og:site_name', content: 'Tide' }),
        meta({ property: 'og:title', content: TITLE }),
        meta({ property: 'og:description', content: DESCRIPTION }),
        meta({ name: 'twitter:card', content: 'summary_large_image' }),
      ];
      if (!site) return tags;
      const image = new URL('share.jpg', site).href;
      const about = {
        '@context': 'https://schema.org',
        '@type': ['WebApplication', 'VisualArtwork'],
        name: 'Tide',
        description: DESCRIPTION,
        url: site,
        image,
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires WebGL 2',
        artform: 'Interactive digital seascape',
        inLanguage: 'en',
        isAccessibleForFree: true,
      };
      return [
        ...tags,
        { tag: 'link', attrs: { rel: 'canonical', href: site }, injectTo: 'head' },
        meta({ property: 'og:url', content: site }),
        meta({ property: 'og:image', content: image }),
        meta({ property: 'og:image:width', content: '1200' }),
        meta({ property: 'og:image:height', content: '630' }),
        meta({ property: 'og:image:alt', content: 'Shells, driftwood and sea glass at the edge of a glowing sea, under the moon' }),
        { tag: 'script', attrs: { type: 'application/ld+json' }, children: JSON.stringify(about), injectTo: 'head' },
      ];
    },
    generateBundle() {
      const robots = ['User-agent: *', 'Allow: /'];
      if (site) {
        robots.push('', `Sitemap: ${site}sitemap.xml`);
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${site}</loc></url>\n</urlset>\n`,
        });
      } else {
        this.warn('The site address is not known, so there is no sitemap, canonical link or share image. See .env.example.');
      }
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `${robots.join('\n')}\n` });
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: './', // relative paths, so the build works from any folder or host
  plugins: [
    tailwindcss(),
    seo(siteAddress(mode)),
    {
      // Vite marks its tags crossorigin, which sandboxed hosts can refuse for same-site files.
      name: 'plain-asset-tags',
      enforce: 'post',
      transformIndexHtml: (html) => html.replaceAll(' crossorigin ', ' ').replaceAll(' crossorigin>', '>'),
    },
  ],
  build: { assetsInlineLimit: 0, modulePreload: { polyfill: false } },
}));
