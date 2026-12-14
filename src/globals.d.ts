// Constante que inyecta tools/build.mjs (esbuild `define`) con la versión de package.json.
declare const __APP_VERSION__: string;

// Imágenes incluidas en app.js (tools/build.mjs, loader dataurl): el módulo exporta su data: URL.
declare module '*.svg' {
  const url: string;
  export default url;
}
declare module '*.png' {
  const url: string;
  export default url;
}
