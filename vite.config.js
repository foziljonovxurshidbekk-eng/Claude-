import { fileURLToPath } from 'node:url';
export default {
  base: './', build: { chunkSizeWarningLimit: 1200 },
  resolve: { alias: { postprocessing: fileURLToPath(new URL('./src/vendor/postprocessing.js', import.meta.url)) } },
};
