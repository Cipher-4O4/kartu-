import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        vault: 'index.html',
        game: 'phaser-demo.html'
      }
    }
  }
});
