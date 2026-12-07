import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Base relativa para o build funcionar em qualquer hospedagem estática ou subpasta.
export default defineConfig({
  base: './',
  plugins: [react()],
});
