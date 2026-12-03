import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('cpp-benchmarks.generated.json')) return 'benchmarks';
          if (id.includes('node_modules')) return 'vendor';
        }
      }
    }
  }
});
