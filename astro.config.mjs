import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import { unified } from '@astrojs/markdown-remark';
import rehypeKatex from 'rehype-katex';
import remarkMath from 'remark-math';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://trihuynh.omnimer.io.vn',
  adapter: cloudflare(),
  integrations: [mdx(), react(), sitemap()],
  redirects: {
    '/cv': '/Huynh-Minh-Tri-Software-Engineer-CV.pdf',
    '/resume': '/Huynh-Minh-Tri-Software-Engineer-CV.pdf',
    '/project': '/projects',
    '/projects/idb': '/experience/idb',
    '/sacombank': '/experience/idb',
    '/blogs': '/blog',
    '/skills': '/blog',
    '/skill': '/blog',
    '/matrix': '/blog',
    '/tot-nghiep': '/graduation',
  },
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [[rehypeKatex, {
        strict: false,
        throwOnError: false
      }]]
    })
  },
  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: {
      include: ['mermaid', 'katex/dist/contrib/auto-render.mjs'],
    },
  }
});
