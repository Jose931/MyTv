// ÚNICO camino para mostrar errores (y el que los registra en el registro de errores).
import { addError } from '../../core/errorlog';
import type { ErrorType } from '../../core/errorlog';
import { t } from '../../core/i18n';
import { getSession } from '../../core/session';
import { showDialog } from './Dialog';

export interface ShowErrorOptions {
  type: ErrorType;
  params?: Record<string, string | number>;
  /** Nombre del contenido afectado (nunca una URL). */
  content?: string | null;
  onRetry?: () => void;
  /** Se ejecuta al pulsar Aceptar o Atrás. */
  onAccept?: () => void;
}

export function showError(opts: ShowErrorOptions): void {
  const message = t('err.' + opts.type, opts.params);
  const session = getSession();
  addError(
    { type: opts.type, username: session ? session.username : null, content: opts.content || null, message },
    session ? session.password : null,
  );
  const accept = () => {
    if (opts.onAccept) opts.onAccept();
  };
  const buttons = [{ label: t('common.accept'), onPress: accept }];
  if (opts.onRetry) buttons.push({ label: t('common.retry'), onPress: opts.onRetry });
  showDialog({ message, buttons, initialFocus: 0, onDismiss: accept });
}
