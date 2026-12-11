import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
  // Igual que tools/build.mjs: el código que lea la versión de la app no debe fallar en las pruebas.
  define: { __APP_VERSION__: JSON.stringify('0.0.0-test') },
});
