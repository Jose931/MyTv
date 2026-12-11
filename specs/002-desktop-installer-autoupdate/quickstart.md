# Quickstart: validar el instalador y la actualización automática

**Feature**: [spec.md](./spec.md) · **Contratos**: [contracts/](./contracts/) · **Datos**: [data-model.md](./data-model.md)

Esta guía sirve para comprobar que la feature funciona de principio a fin. Las secciones 1 a 3 son
para el responsable (preparan instaladores y un feed de prueba). La sección 4 se hace **solo
usando la app y Windows**, como pide el Principio IV.

---

## 1. Requisitos previos

- Windows 10/11 de 64 bits, Node.js y dependencias instaladas (`npm install`).
- `mpv.exe` en `windows/resources/mpv/` (ver el README de esa carpeta).
- Una cuenta IPTV de prueba o el servidor simulado (`npm run mock`), como en la spec 001.
- Para la sección 5 (publicación real): la variable de entorno de usuario `GH_TOKEN` configurada
  según [docs/publicar-version.md](../../docs/publicar-version.md).

## 2. Comprobaciones automáticas

```powershell
npm test          # incluye src/core/update.ts y la paridad de claves ES/EN
npm run typecheck
```

Resultado esperado: todo en verde.

## 3. Preparar dos versiones y un feed local

```powershell
# Instalador "antiguo" (la versión actual, 1.0.0)
npm run package:windows                     # → out/MyTv-Setup-1.0.0.exe
Copy-Item out/MyTv-Setup-1.0.0.exe $env:TEMP\

# Instalador "nuevo" (1.1.0), sin crear commit ni etiqueta
npm version 1.1.0 --no-git-tag-version
npm run package:windows                     # → out/MyTv-Setup-1.1.0.exe + out/latest.yml
New-Item -ItemType Directory -Force $env:TEMP\mytv-feed | Out-Null
Copy-Item out/MyTv-Setup-1.1.0.exe, out/latest.yml $env:TEMP\mytv-feed\
npm version 1.0.0 --no-git-tag-version      # se deja la versión como estaba

# Servir el feed en el puerto 8790 (en otra terminal; el 8787 es del servidor Xtream simulado). Opciones: --slow (descarga lenta) y --cut (corta a la mitad)
node tools/update-server.mjs $env:TEMP\mytv-feed
```

Para abrir la app instalada usando el feed local en vez de GitHub:

```powershell
$env:MYTV_UPDATE_FEED = 'http://localhost:8790/'
& "$env:LOCALAPPDATA\Programs\MyTv\MyTv.exe"
```

## 4. Validación usando solo la app

Cada paso indica el requisito o el criterio que comprueba. Marca ✅ / ❌.

### 4.1 Instalar (User Story 1, SC-001)

| # | Hago | Veo | Comprueba |
|---|------|-----|-----------|
| 1 | Doble clic en `MyTv-Setup-1.0.0.exe` (si sale "Windows protegió su PC": Más información → Ejecutar de todas formas) | Primer paso: elegir idioma, con Español preseleccionado | FR-005, FR-023 |
| 2 | Elijo English, avanzo y vuelvo a empezar con Español | Todos los textos del asistente en el idioma elegido | FR-005, SC-006 |
| 3 | En la carpeta, pulso Examinar y elijo `C:\Program Files` | Aviso "No se puede instalar en esta carpeta…" y vuelta a la página de carpeta | Edge Case |
| 4 | Dejo la carpeta propuesta e instalo | No se piden permisos de administrador | FR-002, FR-025 |
| 5 | Última página | Casilla "Abrir MyTv" marcada. Al pulsar Finalizar, MyTv se abre | FR-025 |
| 6 | Miro el escritorio y el menú Inicio | Acceso "MyTv" con icono de televisor en los dos | FR-003 |
| 7 | Miro la ventana y la barra de tareas | El mismo icono de televisor | FR-004 |
| 8 | Ajustes | "Versión 1.0.0" | FR-021 |
| 9 | Cronometro los pasos 1–5 una persona sin conocimientos técnicos | Menos de 5 minutos | SC-001 |

Antes de seguir, inicia sesión y añade algo a Mi lista y a Seguir viendo. Se usan para comprobar
SC-005.

### 4.2 Actualización con éxito (User Story 2, SC-002, SC-005)

Feed local sin opciones. Abre la app con `MYTV_UPDATE_FEED` (§3).

| # | Hago | Veo | Comprueba |
|---|------|-----|-----------|
| 1 | Abro MyTv | "Actualizando a la versión 1.1.0…", barra de progreso y botón "Omitir" | FR-008, FR-010 |
| 2 | No toco nada | "Instalando…", la app se cierra **sin ninguna ventana del instalador** y se vuelve a abrir sola | FR-012 |
| 3 | Ajustes | "Versión 1.1.0". Del paso 1 al 3, menos de 3 minutos | FR-021, SC-002 |
| 4 | Inicio, Mi lista, Seguir viendo, idioma | Sigo con la sesión iniciada y todo está igual que antes | FR-007, SC-005 |
| 5 | Cierro y vuelvo a abrir | No hay pantalla de actualización. Arranca como siempre (como mucho 3 s más que antes) | FR-009, SC-003 |
| 6 | Repito 4.2 con la app en inglés (reinstala la 1.0.0 encima) | "Updating to version 1.1.0…", "Installing…", "Skip" | FR-020, SC-006 |
| 7 | Mientras se actualiza, doble clic otra vez en el icono del escritorio | No se abre una segunda MyTv ni empieza otra actualización | FR-019 |

### 4.3 Omitir (Clarification 1)

Reinstala la 1.0.0 encima. Feed con `--slow`.

| # | Hago | Veo | Comprueba |
|---|------|-----|-----------|
| 1 | Abro MyTv y pulso "Omitir" (o Esc) | La app se abre en la versión 1.0.0, **sin ningún aviso** | FR-024 |
| 2 | Cierro y vuelvo a abrir | Vuelve a salir "Actualizando a la versión 1.1.0…" | FR-018 |

### 4.4 Fallos (User Story 3, SC-004)

| # | Preparo | Hago | Veo | Comprueba |
|---|---------|------|-----|-----------|
| 1 | Desconecto internet | Abro MyTv | Arranca con la 1.0.0 en 10 s como mucho, sin errores de actualización | FR-016 |
| 2 | Feed parado (sin `update-server`) | Abro MyTv | Igual que el 1 | FR-016 |
| 3 | Feed con `--cut` | Abro MyTv | Empieza a descargar y después aviso "No se ha podido actualizar. Se abrirá la versión actual." La app abre la 1.0.0 y se puede ver contenido | FR-017, SC-004 |
| 4 | Feed con un `latest.yml` cuyo `sha512` he cambiado a mano | Abro MyTv | El mismo aviso que en el 3. Sigue la 1.0.0 | FR-013 |
| 5 | Feed con `--slow` | Abro MyTv y cierro la ventana a mitad de descarga; la vuelvo a abrir | La 1.0.0 funciona y la actualización empieza de nuevo | US3 escenario 4 |
| 6 | Feed con un `latest.yml` de versión `0.9.0` | Abro MyTv | No hay actualización. Sigue la 1.0.0 | Edge Case (no volver atrás) |
| 7 | Feed con la 1.1.0 normal | Abro MyTv y, mientras aparece "Instalando…", termino `MyTv-Setup-1.1.0.exe` desde el Administrador de tareas. Si MyTv no abre, instalo encima la 1.1.0 a mano | La app vuelve a funcionar con la sesión, Mi lista, Seguir viendo y las preferencias intactos | Edge Case "la instalación silenciosa falla a mitad", FR-007 |

### 4.5 Desinstalar (User Story 1, escenarios 7–9)

| # | Hago | Veo | Comprueba |
|---|------|-----|-----------|
| 1 | Aplicaciones instaladas → MyTv → Desinstalar | Pregunta "¿Borrar también tus datos…?" con "No" seleccionado | FR-027 |
| 2 | Respondo No y reinstalo | Sigo con la sesión iniciada, con Mi lista y Seguir viendo | FR-027 |
| 3 | Desinstalo, respondo Sí y reinstalo | Pantalla de acceso vacía, Mi lista y Seguir viendo vacíos | FR-027 |
| 4 | Tras desinstalar | No queda acceso en el escritorio ni en el menú Inicio | FR-006 |

## 5. Publicación real en GitHub (User Story 4)

Siguiendo [docs/publicar-version.md](../../docs/publicar-version.md):

1. Publicar la **1.0.0** (primera versión con esta feature) e instalarla desde la página
   *Releases*. Debe estar `MyTv-Setup-1.0.0.exe` y `latest.yml`.
2. Publicar la **1.1.0**. Abrir la 1.0.0 instalada **sin** `MYTV_UPDATE_FEED`: debe repetirse 4.2
   leyendo de GitHub. Nota: GitHub puede tardar unos minutos en mostrar la *Release* nueva en su
   feed.
3. Comprobar que `GH_TOKEN` no aparece en ningún fichero del repositorio (`git grep` del token) (FR-028).

## 6. Revisión final contra la constitución

- [ ] I. Solo dos dependencias nuevas (`electron-updater`, `rcedit`), justificadas en el plan.
- [ ] II. Pantalla de actualización, avisos, instalador y desinstalador en ES y EN. Guía de instalación en ES (`docs/instalacion-windows.md`) y EN (`docs/en/windows-installation.md`), enlazadas entre sí. Guía de publicación solo en español (para el responsable, FR-022).
- [ ] III. Nada fuera de la spec: la TV no cambia, no hay "preguntar antes" ni versiones beta.
- [ ] IV. La sección 4 se ha completado usando solo la app y Windows.
- [ ] V. Ni el token ni otras claves están en el repositorio. La app no usa credenciales para actualizar.
