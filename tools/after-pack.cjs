// Hook `afterPack` de electron-builder (windows/electron-builder.yml): pone el icono y los datos de
// versión en MyTv.exe con rcedit, antes de que se cree el instalador (FR-003, FR-004).
//
// Sustituye a `signAndEditExecutable`, que está desactivado porque las herramientas de firma
// (winCodeSign) no se pueden descomprimir sin permisos de administrador. Sin este paso, MyTv.exe y
// sus accesos directos mostrarían el icono de Electron.
'use strict';

const path = require('path');

/** rcedit 5 es solo ESM y exporta { rcedit }; versiones anteriores exportaban la función directamente. */
async function loadRcedit() {
  const mod = await import('rcedit');
  const fn = typeof mod.rcedit === 'function' ? mod.rcedit : mod.default && (mod.default.rcedit || mod.default);
  if (typeof fn !== 'function') throw new Error('No se ha podido cargar rcedit: formato de exportación desconocido.');
  return fn;
}

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;

  const rcedit = await loadRcedit();
  const exe = path.join(context.appOutDir, 'MyTv.exe');
  const icon = path.resolve(__dirname, '..', 'windows', 'build', 'icon.ico');
  const version = context.packager.appInfo.version;

  await rcedit(exe, {
    icon,
    'file-version': version,
    'product-version': version,
    'version-string': {
      ProductName: 'MyTv',
      FileDescription: 'MyTv',
      OriginalFilename: 'MyTv.exe',
    },
  });
  console.log(`  • rcedit: icono y versión ${version} aplicados a MyTv.exe`);
};
