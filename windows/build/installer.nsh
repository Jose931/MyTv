; Personalización del instalador y del desinstalador de MyTv (NSIS asistido de electron-builder).
; Contrato: specs/002-desktop-installer-autoupdate/contracts/installer-release.md
;
; Ojo con el orden: electron-builder incluye este fichero ANTES de cargar los idiomas y de montar
; las páginas. Por eso:
;   - los LangString van dentro de customHeader (se inserta después de cargar los idiomas);
;   - lo que debe existir antes de una página (el texto de la casilla final y la comprobación de la
;     carpeta) se define aquí arriba o en customWelcomePage, que se inserta antes de la página de carpeta;
;   - el idioma español de electron-builder es "SpanishInternational" (LCID 3082), no "Spanish".
; Este fichero se guarda en UTF-8 con BOM para que NSIS muestre bien los acentos.

; ---------- Casilla final "Abrir MyTv" (FR-025) ----------
; La define antes de que assistedInstaller.nsh monte la página final. El texto sale de un LangString.
!ifndef BUILD_UNINSTALLER
  !define MUI_FINISHPAGE_RUN_TEXT "$(mytvOpen)"
!endif

; ---------- Textos propios, en español (3082) y en inglés ----------
!macro customHeader
  LangString mytvOpen ${LANG_SPANISHINTERNATIONAL} "Abrir MyTv"
  LangString mytvOpen ${LANG_ENGLISH} "Open MyTv"

  LangString mytvDirNotWritable ${LANG_SPANISHINTERNATIONAL} "No se puede instalar en esta carpeta sin permisos de administrador. Elige otra carpeta."
  LangString mytvDirNotWritable ${LANG_ENGLISH} "MyTv cannot be installed in this folder without administrator permissions. Please choose another folder."

  LangString mytvDeleteData ${LANG_SPANISHINTERNATIONAL} "¿Borrar también tus datos (cuenta, Mi lista, Seguir viendo y preferencias)?"
  LangString mytvDeleteData ${LANG_ENGLISH} "Also delete your data (account, My list, Continue watching and preferences)?"
!macroend

; ---------- Solo para el usuario actual (FR-002) ----------
; Sin esto el asistente enseña una página "¿Para quién se instalará?" con la opción de todos los
; usuarios desactivada ("must run as admin", sin traducir). Se fuerza la instalación por usuario y
; esa página se salta, tanto al instalar como al desinstalar.
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

; ---------- Idioma preseleccionado (FR-005) ----------
; El selector de idioma (displayLanguageSelector) sale con el español marcado aunque Windows esté en inglés.
!macro preInit
  StrCpy $LANGUAGE ${LANG_SPANISHINTERNATIONAL}
!macroend

; ---------- Carpeta en la que no se puede escribir (Edge Case "carpeta protegida") ----------
; Nunca se pide administrador (FR-002). En su lugar, justo después de la página de carpeta (y antes de
; copiar nada) se prueba a crear la carpeta y un fichero dentro:
;   - si se puede, la página se salta con Abort y el usuario no ve nada;
;   - si no, se muestra una página con el aviso y "Siguiente" desactivado: el usuario vuelve con
;     "< Atrás" a la página de carpeta y elige otra.
; Es la forma que no depende de trucos de navegación (probados: dejaban el asistente en un estado raro).
; Tampoco sirve la función de salida de la página de carpeta: ahí $INSTDIR aún no tiene la carpeta
; nueva, y la página "para quién se instala" se come la definición pendiente.
; En modo silencioso (actualizaciones) no hace nada: nunca hay ventanas ni preguntas.
!macro customPageAfterChangeDir
  Page custom mytvDirCheckPage

  Function mytvDirCheckPage
    ${if} ${Silent}
      Abort
    ${endIf}
    ClearErrors
    CreateDirectory "$INSTDIR"
    ${ifNot} ${Errors}
      FileOpen $0 "$INSTDIR\.mytv-write-test" w
      ${ifNot} ${Errors}
        FileClose $0
        Delete "$INSTDIR\.mytv-write-test"
        Abort ; carpeta correcta: se salta esta página
      ${endIf}
    ${endIf}

    nsDialogs::Create 1018
    Pop $0
    ${NSD_CreateLabel} 0 10u 100% 40u "$(mytvDirNotWritable)"
    Pop $0
    GetDlgItem $0 $HWNDPARENT 1 ; botón Siguiente
    EnableWindow $0 0
    nsDialogs::Show
  FunctionEnd
!macroend

; ---------- Desinstalador: ¿borrar los datos? (FR-027) ----------
; Solo al desinstalar de verdad. Una actualización (--updated) o el modo silencioso nunca preguntan ni
; borran: "No" es el botón por defecto y la respuesta en silencio (/SD IDNO).
!macro customUnInstall
  ${ifNot} ${isUpdated}
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "$(mytvDeleteData)" /SD IDNO IDNO mytvKeepData
      ; Datos de Electron (cuenta, Mi lista, Seguir viendo, preferencias, catálogo y registro de errores)
      RMDir /r "$APPDATA\mytv"
      ; Caché de descargas del actualizador
      RMDir /r "$LOCALAPPDATA\mytv-updater"
    mytvKeepData:
  ${endIf}
  ; El directorio de trabajo del desinstalador es la carpeta de instalación y eso impide borrarla:
  ; se sale de ella y se quita si ha quedado vacía (RMDir sin /r no borra nada que tenga contenido).
  SetOutPath "$TEMP"
  RMDir "$INSTDIR"
!macroend
