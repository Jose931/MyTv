// Constante que inyecta tools/build.mjs (esbuild `define`) con la versión de package.json.
declare const __APP_VERSION__: string;

// Dirección del servicio de cuentas, sin barra final (tools/build.mjs la lee de MYTV_ACCOUNT_URL en .env.local).
declare const __ACCOUNT_URL__: string;

// true solo en la versión de diagnóstico de tirones (tools/build.mjs --diag). Temporal (spec 005, D-01).
declare const __DIAG__: boolean;

// Ficheros SQL importados como texto (las pruebas del servicio aplican service/schema.sql).
declare module '*.sql?raw' {
  const sql: string;
  export default sql;
}

// Imágenes incluidas en app.js (tools/build.mjs, loader dataurl): el módulo exporta su data: URL.
declare module '*.svg' {
  const url: string;
  export default url;
}
declare module '*.png' {
  const url: string;
  export default url;
}
