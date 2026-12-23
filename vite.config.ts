import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
    // The 3D library and the list of chips change rarely, so visitors can keep their copies of them.
    rollupOptions: { output: { manualChunks: (id: string) => (id.includes('node_modules/three') ? 'three' : id.endsWith('catalogue/data.json') ? 'chips' : undefined) } },
  },
});
