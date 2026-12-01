import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// KaTeX's CSS lists woff2 + woff + ttf for every font. All modern browsers use woff2,
// so drop the other two (saves ~1.5 MB when everything is inlined into one file).
const katexWoff2Only = {
  name: 'katex-woff2-only',
  enforce: 'pre',
  transform(code, id) {
    if (!id.includes('katex') || !id.endsWith('.css')) return null;
    return code.replace(/,\s*url\([^)]*\.woff\) format\("woff"\)/g, '').replace(/,\s*url\([^)]*\.ttf\) format\("truetype"\)/g, '');
  },
};

// `npm run build:single` inlines everything into one HTML file (handy for sharing a preview).
// `--mode mock` swaps @supabase/supabase-js for an in-browser fake (test/fakeSupabase.js) to test the
// cloud flow without a real project. It reads VITE_SUPABASE_* from .env.mock.
export default defineConfig(({ mode }) => ({
  plugins: [katexWoff2Only, react(), (mode === 'single' || mode === 'mock') && viteSingleFile()].filter(Boolean),
  resolve:
    mode === 'mock' ? { alias: { '@supabase/supabase-js': fileURLToPath(new URL('./test/fakeSupabase.js', import.meta.url)) } } : {},
  build: mode === 'single' || mode === 'mock' ? { assetsInlineLimit: 100_000_000 } : {},
}));
