// Resend over plain fetch (same pattern as mecha-dios). Without RESEND_API_KEY outside
// production, emails are logged instead of sent so the flow can be tested locally.

const API = 'https://api.resend.com';

const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]
  );

async function resend(path, body, method = 'POST') {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.VERCEL_ENV === 'production') {
      console.error('RESEND_API_KEY is not set');
      return false;
    }
    console.log(
      `\n[dev] Resend ${method} ${path}\n${JSON.stringify(body, null, 2)}`
    );
    return true;
  }
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok)
    console.error('Resend error', path, res.status, await res.text());
  return res.ok;
}

const send = (to, subject, text, html) =>
  resend('/emails', {
    from: process.env.CASSETICA_FROM,
    to: [to],
    subject,
    text,
    html,
  });

const COPY = {
  es: {
    linkSubject: 'Confirma tu email y recibe tu código CASSÉTICA',
    linkText:
      'Pulsa el enlace para confirmar tu email y ver tu código de descuento:',
    linkButton: 'Ver mi código',
    linkIgnore: 'Si no te registraste en CASSÉTICA, ignora este correo.',
    codeSubject: (code) => `Tu código CASSÉTICA: ${code}`,
    codeText: (value) =>
      `Tu código vale ${value}. Preséntalo en una disquería participante para canjearlo.`,
    codeQr: 'En la tienda pueden escanear este QR para canjear tu código.',
  },
  en: {
    linkSubject: 'Confirm your email and get your CASSÉTICA code',
    linkText:
      'Click the link to confirm your email and see your discount code:',
    linkButton: 'See my code',
    linkIgnore: "If you didn't sign up for CASSÉTICA, ignore this email.",
    codeSubject: (code) => `Your CASSÉTICA code: ${code}`,
    codeText: (value) =>
      `Your code is worth ${value}. Show it at a participating record store to redeem it.`,
    codeQr: 'The store can scan this QR to redeem your code.',
  },
};

const copy = (locale) => COPY[locale] || COPY.es;

export function sendMagicLink(to, url, locale) {
  const c = copy(locale);
  return send(
    to,
    c.linkSubject,
    `${c.linkText}\n\n${url}\n\n${c.linkIgnore}`,
    `<p>${c.linkText}</p><p><a href="${esc(url)}" style="display:inline-block;padding:12px 20px;background:#111;color:#fff;text-decoration:none;font-weight:bold">${c.linkButton}</a></p><p style="color:#666;font-size:12px">${c.linkIgnore}</p>`
  );
}

// origin: site URL for the QR image (store staff scan it to open the code in /admin).
export function sendCode(to, code, value, locale, origin) {
  const c = copy(locale);
  const qr = `${origin}/api/cassetica/qr?c=${encodeURIComponent(code)}`;
  return send(
    to,
    c.codeSubject(code),
    `${code}\n\n${c.codeText(value)}`,
    `<p style="font-size:32px;font-weight:900;letter-spacing:2px">${esc(code)}</p><p>${esc(c.codeText(value))}</p><p><img src="${esc(qr)}" width="240" height="240" alt="QR ${esc(code)}" style="display:block"></p><p style="color:#666;font-size:12px">${esc(c.codeQr)}</p>`
  );
}

export function sendAdminCode(to, code, locale) {
  const es = locale !== 'en';
  const subject = es
    ? `Tu código de acceso al panel: ${code}`
    : `Your panel access code: ${code}`;
  const text = es
    ? 'Escribe este código en el panel para entrar. Caduca en 10 minutos.'
    : 'Enter this code in the panel to log in. It expires in 10 minutes.';
  return send(
    to,
    subject,
    `${code}\n\n${text}`,
    `<p style="font-size:32px;font-weight:900;letter-spacing:6px">${esc(code)}</p><p>${esc(text)}</p>`
  );
}

export function notifyTeam(user, code, value) {
  const lines = [
    `Nombre: ${user.name}`,
    `Email: ${user.email}`,
    `Teléfono: ${user.phone}`,
    `Código: ${code || 'sin código (bolsa agotada)'}`,
    `Valor: ${value || '-'}`,
    `Acepta novedades: ${user.marketing_consent_at ? 'sí' : 'no'}`,
    `Origen: ${user.qr_ref || '-'}`,
  ];
  return send(
    process.env.CASSETICA_NOTIFY_TO,
    `[CASSÉTICA] Nuevo registro verificado — ${user.name}`,
    lines.join('\n'),
    `<p>${lines.map(esc).join('<br>')}</p>`
  );
}

// Only for people who opted in to news. Create-contact behaviour on duplicates is
// undocumented, so on failure fall back to adding the existing contact to the segment.
export async function addToSegment(email, name) {
  const segment = process.env.RESEND_SEGMENT_ID;
  if (!segment) return;
  const created = await resend('/contacts', {
    email,
    first_name: name,
    unsubscribed: false,
    segments: [{ id: segment }],
  });
  if (!created)
    await resend(`/contacts/${encodeURIComponent(email)}/segments/${segment}`);
}

// Admin removed the news opt-in: unsubscribe the contact from Resend broadcasts.
export const unsubscribeContact = (email) =>
  resend(
    `/contacts/${encodeURIComponent(email)}`,
    { unsubscribed: true },
    'PATCH'
  );
