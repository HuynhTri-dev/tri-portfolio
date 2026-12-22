import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import { unified } from '@astrojs/markdown-remark';
import rehypeKatex from 'rehype-katex';
import remarkMath from 'remark-math';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import webpManifest from './src/data/webp-manifest.json' with { type: 'json' };

const WEBP_PATHS = new Set(webpManifest);

/** Serves the generated `.webp` twin for public PNG/JPG images in Markdown/MDX and lazy-loads them. */
function rehypeOptimizedImages() {
  const visit = (node) => {
    if (node.type === 'element' && node.tagName === 'img' && node.properties) {
      const src = node.properties.src;
      if (typeof src === 'string' && src.startsWith('/')) {
        const webp = src.replace(/\.(png|jpe?g)$/i, '.webp');
        if (webp !== src && WEBP_PATHS.has(webp)) node.properties.src = webp;
      }
      node.properties.loading ??= 'lazy';
      node.properties.decoding ??= 'async';
    }
    // Raw <img /> written as JSX inside MDX files
    if ((node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') && node.name === 'img') {
      const attrs = node.attributes ?? [];
      const has = (name) => attrs.some((attr) => attr.type === 'mdxJsxAttribute' && attr.name === name);
      const src = attrs.find((attr) => attr.type === 'mdxJsxAttribute' && attr.name === 'src');
      if (src && typeof src.value === 'string' && src.value.startsWith('/')) {
        const webp = src.value.replace(/\.(png|jpe?g)$/i, '.webp');
        if (webp !== src.value && WEBP_PATHS.has(webp)) src.value = webp;
      }
      if (!has('loading')) attrs.push({ type: 'mdxJsxAttribute', name: 'loading', value: 'lazy' });
      if (!has('decoding')) attrs.push({ type: 'mdxJsxAttribute', name: 'decoding', value: 'async' });
      node.attributes = attrs;
    }
    if (Array.isArray(node.children)) node.children.forEach(visit);
  };
  return (tree) => visit(tree);
}

/** Wraps every Markdown/MDX <table> in a scroll container so wide tables never overflow the page on mobile. */
function rehypeTableScroll() {
  const wrap = (node) => {
    if (!Array.isArray(node.children)) return;
    node.children = node.children.map((child) => {
      if (child.type === 'element' && child.tagName === 'table') {
        return { type: 'element', tagName: 'div', properties: { className: ['table-scroll'] }, children: [child] };
      }
      wrap(child);
      return child;
    });
  };
  return (tree) => wrap(tree);
}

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
      rehypePlugins: [rehypeTableScroll, rehypeOptimizedImages, [rehypeKatex, {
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
