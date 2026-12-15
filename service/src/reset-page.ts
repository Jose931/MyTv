// Textos del correo de recuperación y página para poner la contraseña nueva
// (specs/004-mytv-profiles/contracts/pantallas.md §10, research D-03).

export type Lang = 'es' | 'en';

export const TEXTS: Record<Lang, Record<
  'subject' | 'body' | 'action' | 'validity' | 'ignore'
  | 'title' | 'password' | 'repeat' | 'save' | 'shortPassword' | 'mismatch' | 'done' | 'badLink',
  string
>> = {
  es: {
    subject: 'Pon una contraseña nueva en MyTv',
    body: 'Has pedido cambiar la contraseña de tu cuenta de MyTv. Pulsa el enlace para poner una nueva.',
    action: 'Poner contraseña nueva',
    validity: 'El enlace vale 1 hora y solo se puede usar una vez.',
    ignore: 'Si no lo has pedido tú, no hagas nada: tu contraseña sigue igual.',
    title: 'Contraseña nueva',
    password: 'Contraseña nueva',
    repeat: 'Repite la contraseña nueva',
    save: 'Guardar',
    shortPassword: 'La contraseña debe tener al menos 8 caracteres',
    mismatch: 'Las contraseñas no coinciden',
    done: 'Contraseña cambiada. Ya puedes entrar en MyTv con ella en todos tus dispositivos.',
    badLink: 'El enlace ha caducado o ya se ha usado. Pide otro desde MyTv.',
  },
  en: {
    subject: 'Set a new MyTv password',
    body: 'You asked to change your MyTv account password. Use the link to set a new one.',
    action: 'Set new password',
    validity: 'The link is valid for 1 hour and can only be used once.',
    ignore: "If you didn't ask for this, do nothing: your password stays the same.",
    title: 'New password',
    password: 'New password',
    repeat: 'Repeat new password',
    save: 'Save',
    shortPassword: 'The password must have at least 8 characters',
    mismatch: 'The passwords do not match',
    done: 'Password changed. You can now use it to sign in to MyTv on all your devices.',
    badLink: 'The link has expired or has already been used. Request another one from MyTv.',
  },
};

export const readLang = (value: unknown): Lang => (value === 'en' ? 'en' : 'es');

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (c) => ENTITIES[c]);

export function resetMail(lang: Lang, link: string): { subject: string; text: string; html: string } {
  const t = TEXTS[lang];
  return {
    subject: t.subject,
    text: [t.body, link, t.validity, t.ignore].join('\n\n'),
    html: `<p>${escapeHtml(t.body)}</p><p><a href="${escapeHtml(link)}">${escapeHtml(t.action)}</a></p>`
      + `<p>${escapeHtml(t.validity)}</p><p>${escapeHtml(t.ignore)}</p>`,
  };
}

const STYLE = `
*{box-sizing:border-box}
body{margin:0;padding:24px 16px;background:#0f1118;color:#f2f4f8;font:18px/1.5 "Segoe UI",Roboto,Arial,sans-serif}
main{max-width:420px;margin:0 auto}
.logo{color:#4f8cff;font-size:40px;font-weight:700;letter-spacing:2px}
h1{font-size:26px;margin:8px 0 20px}
label{display:block;margin-bottom:18px;color:#9aa3b5}
input{display:block;width:100%;margin-top:6px;padding:12px;font:inherit;color:#f2f4f8;background:#161a25;border:2px solid #3a4157;border-radius:8px}
button{width:100%;padding:14px;font:inherit;font-weight:600;color:#0f1118;background:#ffd54a;border:0;border-radius:8px}
.warning{color:#ff8a80}`;

// El enlace lleva un código: no se guarda en la caché ni se envía a otros sitios, y la página no carga nada de fuera.
const HEADERS: Record<string, string> = {
  'Content-Type': 'text/html; charset=utf-8',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
};

function page(lang: Lang, status: number, content: string): Response {
  const title = escapeHtml(TEXTS[lang].title);
  return new Response(
    `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">`
      + `<title>MyTv · ${title}</title><style>${STYLE}</style></head><body><main><div class="logo">MyTv</div><h1>${title}</h1>${content}</main></body></html>`,
    { status, headers: HEADERS },
  );
}

/** Formulario. `warning`: por qué no se ha guardado el intento anterior. */
export function resetForm(lang: Lang, token: string, warning?: 'shortPassword' | 'mismatch'): Response {
  const t = TEXTS[lang];
  const field = (name: string, label: string) =>
    `<label>${escapeHtml(label)}<input type="password" name="${name}" autocomplete="new-password"></label>`;
  return page(
    lang,
    warning ? 400 : 200,
    (warning ? `<p class="warning" role="alert">${escapeHtml(t[warning])}</p>` : '')
      + `<form method="post" action="/reset"><input type="hidden" name="token" value="${escapeHtml(token)}"><input type="hidden" name="lang" value="${lang}">`
      + `${field('password', t.password)}${field('repeat', t.repeat)}<button type="submit">${escapeHtml(t.save)}</button></form>`,
  );
}

export function resetMessage(lang: Lang, key: 'done' | 'badLink'): Response {
  return page(lang, key === 'done' ? 200 : 400, `<p>${escapeHtml(TEXTS[lang][key])}</p>`);
}
