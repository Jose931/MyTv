// Constante que inyecta tools/build.mjs (esbuild `define`) con la versión de package.json.
declare const __APP_VERSION__: string;

// Dirección del servicio de cuentas, sin barra final (tools/build.mjs la lee de MYTV_ACCOUNT_URL en .env.local).
declare const __ACCOUNT_URL__: string;

// Dirección de TheIntroDB, sin barra final. Solo cambia para probar en local (MYTV_INTRO_URL).
declare const __INTRO_URL__: string;

// Sitio de versiones de la TV, terminado en "/". Solo lo usa el cargador (src/loader). Solo cambia para probar (MYTV_TV_FEED).
declare const __TV_FEED__: string;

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
