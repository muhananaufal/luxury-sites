import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const root = resolve(import.meta.dirname, 'sites');

export default defineConfig({
  root,
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve(root, 'index.html'),
        riva: resolve(root, 'riva/index.html'),
        rivaSuite: resolve(root, 'riva/suite.html'),
        lunara: resolve(root, 'lunara/index.html'),
        lunaraVillas: resolve(root, 'lunara/villas.html'),
        arboria: resolve(root, 'arboria/index.html'),
        arboriaDestinations: resolve(root, 'arboria/destinations.html'),
        solenne: resolve(root, 'solenne/index.html'),
        solenneApartments: resolve(root, 'solenne/apartments.html'),
        salanero: resolve(root, 'salanero/index.html'),
        salaneroSuite: resolve(root, 'salanero/suite.html'),
      },
    },
  },
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
