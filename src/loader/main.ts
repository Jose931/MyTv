// Cargador de la TV (spec 006, contracts/cargador.md). Se instala a mano y no puede actualizarse solo:
// es pequeño, no importa nada de fuera de esta carpeta y, ante cualquier fallo suyo, abre la versión incluida.

/** Ejecuta la versión que viene en el paquete. */
function runInstalled(): void {
  const script = document.createElement('script');
  script.src = 'app.js';
  document.body.appendChild(script);
}

if (typeof document !== 'undefined') runInstalled();
