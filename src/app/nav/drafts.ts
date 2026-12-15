// Lo escrito en las pantallas de acceso. Solo en memoria: se conserva al ir al registro de errores y volver.

/** Compartido entre las pantallas de acceso de MAIN. Las contraseñas no se comparten ni se conservan. */
export const mainDraft = { email: '' };

export const iptvDraft = { server: '', username: '', password: '' };

/** Deja escritos el servidor y el usuario, para que solo falte la contraseña. */
export function prefillIptv(data: { server: string; username: string } | null): void {
  iptvDraft.server = data ? data.server : '';
  iptvDraft.username = data ? data.username : '';
  iptvDraft.password = '';
}

export function clearDrafts(): void {
  mainDraft.email = '';
  prefillIptv(null);
}
