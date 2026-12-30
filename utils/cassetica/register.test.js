// Customer registration: one active code per person, emailed at most once a minute,
// "Reenviar" without a new captcha. `sql`, Turnstile and emails are faked.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import register from '@/pages/api/cassetica/register';
import { signToken } from '@/utils/cassetica/token';

const fake = vi.hoisted(() => ({ queries: [], results: [], mails: [] }));

vi.mock('@/utils/cassetica/db', () => ({
  default: async (strings, ...params) => {
    fake.queries.push({ text: strings.join('?'), params });
    return fake.results.shift() ?? [];
  },
}));
vi.mock('@/utils/cassetica/email', () => ({
  sendCode: async (to, locale, data) => {
    fake.mails.push({ to, ...data });
    return true;
  },
}));

const call = async (body) => {
  let status;
  let json;
  const res = {
    status: (code) => {
      status = code;
      return res;
    },
    json: (data) => {
      json = data;
      return res;
    },
    end: () => res,
  };
  await register({ method: 'POST', body, headers: { host: 'x.test' } }, res);
  return { status, json };
};

const form = {
  t: 'qr-token',
  name: 'Ana',
  email: ' Ana@Example.com ',
  phone: '+56 9 1234 5678',
  privacy: true,
  turnstileToken: 'ok',
  locale: 'es',
};
const user = { id: 7, email: 'ana@example.com', locale: 'es' };

beforeEach(() => {
  process.env.CASSETICA_QR_TOKEN = 'qr-token';
  process.env.CASSETICA_SECRET = 'test-secret';
  fake.queries = [];
  fake.results = [];
  fake.mails = [];
  vi.stubGlobal('fetch', async () => ({
    json: async () => ({ success: true }),
  }));
});

describe('register', () => {
  it('emails the active code with its page link and returns a resend token', async () => {
    // upsert user → active code → claim sent_at → stores
    fake.results = [
      [user],
      [{ id: 11, code: 'CASS-AAAAAA' }],
      [{ id: 11 }],
      [{ name: 'Tienda' }],
    ];
    const { status, json } = await call(form);
    expect(status).toBe(200);
    expect(json.resend).toBeTruthy();
    expect(fake.queries[0].params).toContain('ana@example.com');
    // Existing person: only locale and opt-in change, never name/phone.
    expect(fake.queries[0].text).not.toMatch(/name = excluded/);
    expect(fake.queries[1].text).toMatch(/used_at is null/);
    expect(fake.mails).toHaveLength(1);
    expect(fake.mails[0]).toMatchObject({
      to: 'ana@example.com',
      code: 'CASS-AAAAAA',
    });
    expect(fake.mails[0].url).toMatch(/\/cassetica\/codigo\?token=/);
  });

  it('sends nothing again within the cooldown, but answers the same', async () => {
    fake.results = [[user], [{ id: 11, code: 'CASS-AAAAAA' }], []]; // claim fails
    const { status } = await call(form);
    expect(status).toBe(200);
    expect(fake.mails).toHaveLength(0);
  });

  it('rejects a wrong QR token or a missing consent before any query', async () => {
    expect((await call({ ...form, t: 'nope' })).status).toBe(422);
    expect((await call({ ...form, privacy: false })).status).toBe(422);
    expect(fake.queries).toHaveLength(0);
  });

  it('rejects a failed captcha', async () => {
    vi.stubGlobal('fetch', async () => ({
      json: async () => ({ success: false }),
    }));
    expect((await call(form)).status).toBe(403);
    expect(fake.queries).toHaveLength(0);
  });

  it('resends with the token (no captcha), and refuses other tokens', async () => {
    fake.results = [
      [user],
      [{ id: 11, code: 'CASS-AAAAAA' }],
      [{ id: 11 }],
      [],
    ];
    const resend = signToken({ k: 'resend', u: 7 }, 60);
    expect((await call({ resend })).status).toBe(200);
    expect(fake.mails).toHaveLength(1);
    const session = signToken({ k: 'session', a: 'x' }, 60);
    expect((await call({ resend: session })).status).toBe(422);
  });
});
