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
    codeSubject: (code) => `Tu código CASSÉTICA: ${code}`,
    codeIntro: 'Este es tu código CASSÉTICA:',
    codeHow:
      'Lleva el cassette a una de estas tiendas. Allí escanean este QR (o les dices tu código), recogen el cassette y te entregan tu beneficio en el momento.',
    codeStores: 'Tiendas participantes',
    codeButton: 'Ver mi código',
    codeIgnore: 'Si no te registraste en CASSÉTICA, ignora este correo.',
    receiptSubject: (benefit) => `Tu beneficio CASSÉTICA: ${benefit}`,
    receiptText: (store, date) =>
      `Gracias por devolver tu cassette en ${store} el ${date}. Este es el beneficio que recibiste:`,
    receiptAgain:
      'El cassette ya está listo para su próxima persona. ¿Tienes otro? Escanea su QR y recibirás un código nuevo.',
  },
  en: {
    codeSubject: (code) => `Your CASSÉTICA code: ${code}`,
    codeIntro: 'This is your CASSÉTICA code:',
    codeHow:
      'Take the cassette to one of these stores. They scan this QR (or you tell them your code), take the cassette back and hand you your benefit on the spot.',
    codeStores: 'Participating stores',
    codeButton: 'See my code',
    codeIgnore: "If you didn't sign up for CASSÉTICA, ignore this email.",
    receiptSubject: (benefit) => `Your CASSÉTICA benefit: ${benefit}`,
    receiptText: (store, date) =>
      `Thanks for returning your cassette at ${store} on ${date}. This is the benefit you got:`,
    receiptAgain:
      'The cassette is ready for its next person. Got another one? Scan its QR to get a new code.',
  },
};

const copy = (locale) => COPY[locale] || COPY.es;
const storeLine = (s) => (s.city ? `${s.name} (${s.city})` : s.name);

// url: the "Tu código" page. origin: site URL for the QR image (staff scan it to open
// /admin/cassetica/canjear). The page shows the QR too, for mail apps that block images.
export function sendCode(to, locale, { code, url, stores, origin }) {
  const c = copy(locale);
  const qr = `${origin}/api/cassetica/qr?c=${encodeURIComponent(code)}`;
  const list = stores.map(storeLine);
  return send(
    to,
    c.codeSubject(code),
    [
      c.codeIntro,
      code,
      c.codeHow,
      `${c.codeStores}:\n${list.map((s) => `- ${s}`).join('\n')}`,
      `${c.codeButton}: ${url}`,
      c.codeIgnore,
    ].join('\n\n'),
    `<p>${esc(c.codeIntro)}</p><p style="font-size:32px;font-weight:900;letter-spacing:2px">${esc(code)}</p><p><img src="${esc(qr)}" width="240" height="240" alt="QR ${esc(code)}" style="display:block"></p><p>${esc(c.codeHow)}</p><p><strong>${esc(c.codeStores)}</strong><br>${list.map(esc).join('<br>')}</p><p><a href="${esc(url)}" style="display:inline-block;padding:12px 20px;background:#111;color:#fff;text-decoration:none;font-weight:bold">${esc(c.codeButton)}</a></p><p style="color:#666;font-size:12px">${esc(c.codeIgnore)}</p>`
  );
}

// After the store took the cassette back: what they got, as a receipt.
export function sendReceipt(
  to,
  locale,
  { benefit, description, store, usedAt }
) {
  const c = copy(locale);
  const date = new Date(usedAt).toLocaleDateString(
    locale === 'en' ? 'en' : 'es'
  );
  return send(
    to,
    c.receiptSubject(benefit),
    [c.receiptText(store, date), benefit, description, c.receiptAgain]
      .filter(Boolean)
      .join('\n\n'),
    `<p>${esc(c.receiptText(store, date))}</p><p style="font-size:24px;font-weight:900">${esc(benefit)}</p>${description ? `<p>${esc(description)}</p>` : ''}<p style="color:#666;font-size:12px">${esc(c.receiptAgain)}</p>`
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

// Team heads-up on each redemption (CASSETICA_NOTIFY_TO).
export function notifyTeam(user, { code, benefit, store }) {
  const lines = [
    `Nombre: ${user.name}`,
    `Email: ${user.email}`,
    `Teléfono: ${user.phone}`,
    `Código: ${code}`,
    `Beneficio: ${benefit}`,
    `Tienda: ${store}`,
    `Acepta novedades: ${user.marketing_consent_at ? 'sí' : 'no'}`,
    `Origen: ${user.qr_ref || '-'}`,
  ];
  return send(
    process.env.CASSETICA_NOTIFY_TO,
    `[CASSÉTICA] Cassette recibido en ${store} — ${user.name}`,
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
