// Envío del correo de recuperación con la API HTTP de Brevo (research D-02).
import { ApiError } from './common';
import type { Env } from './common';
import { resetMail } from './reset-page';
import type { Lang } from './reset-page';

const URL_BREVO = 'https://api.brevo.com/v3/smtp/email';
/** Menos que la espera de la app (15 s): así recibe el motivo y no un fallo de conexión. */
const TIMEOUT_MS = 10000;

/** Cualquier fallo → MAIL_FAILED. Ni el correo, ni el enlace, ni la clave se escriben en el registro. */
export async function sendResetMail(env: Env, to: string, link: string, lang: Lang): Promise<void> {
  if (!env.BREVO_API_KEY || !env.MAIL_FROM) {
    // Solo en local ("npm run service:dev"): publicado, la dirección nunca es localhost.
    if (new URL(link).hostname !== 'localhost') throw new ApiError('MAIL_FAILED');
    console.log('Enlace para poner una contraseña nueva:', link);
    return;
  }
  const mail = resetMail(lang, link);
  let status = 0;
  try {
    const response = await fetch(URL_BREVO, {
      method: 'POST',
      headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: 'MyTv', email: env.MAIL_FROM },
        to: [{ email: to }],
        subject: mail.subject,
        textContent: mail.text,
        htmlContent: mail.html,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) return;
    status = response.status;
  } catch (e) {
    // Sin respuesta de Brevo.
  }
  console.error('Brevo no ha aceptado el correo:', status || 'sin respuesta');
  throw new ApiError('MAIL_FAILED');
}
