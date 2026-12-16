import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/service/**/*.test.ts'],
    environment: 'node',
  },
  // Igual que tools/build.mjs: el código que lea estas constantes no debe fallar en las pruebas.
  define: {
    __APP_VERSION__: JSON.stringify('0.0.0-test'),
    __ACCOUNT_URL__: JSON.stringify('http://localhost:8790'),
    __INTRO_URL__: JSON.stringify('http://intro.test/v4'),
    __TV_FEED__: JSON.stringify('https://tv.test/MyTv/'),
  },
});
