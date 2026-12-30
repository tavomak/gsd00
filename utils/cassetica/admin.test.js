// /admin permissions. No DB: `sql`, the session and emails are faked, so this checks who may
// call what and the guards each statement carries (not Postgres itself).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import update from '@/pages/api/cassetica/admin/update';
import access from '@/pages/api/admin/access';
import exportCsv from '@/pages/api/cassetica/admin/export';

// Each sql call takes the next queued result ([] when none).
const fake = vi.hoisted(() => ({ admin: null, queries: [], results: [] }));

vi.mock('@/utils/cassetica/db', () => ({
  default: async (strings, ...params) => {
    fake.queries.push({ text: strings.join('?'), params });
    return fake.results.shift() ?? [];
  },
}));
vi.mock('@/utils/cassetica/session', () => ({
  getAdmin: async () => fake.admin,
}));
const sent = vi.hoisted(() => []);
vi.mock('@/utils/cassetica/email', () => ({
  sendCode: async () => true,
  sendReceipt: async (to) => sent.push(['receipt', to]),
  notifyTeam: async () => sent.push(['team']),
  addToSegment: async (to) => sent.push(['segment', to]),
  unsubscribeContact: async () => true,
}));

const call = async (handler, { method = 'POST', body = {}, admin = null }) => {
  fake.admin = admin;
  let status;
  const res = {
    status: (code) => {
      status = code;
      return res;
    },
    json: () => res,
    end: () => res,
    send: () => res,
    setHeader: () => res,
  };
  await handler({ method, body, query: {}, headers: { host: 'x' } }, res);
  return status;
};

const store = { email: 's@x.co', role: 'store', store_id: 1 };
const sup = { email: 'a@x.co', role: 'super', store_id: null };
const code = 'CASS-AAAAAA';

beforeEach(() => {
  fake.queries = [];
  fake.results = [];
  sent.length = 0;
});

describe('who may call what', () => {
  it('rejects logged-out calls', async () => {
    expect(await call(update, { body: { action: 'redeem', code } })).toBe(401);
  });

  it.each(['save_benefit', 'delete_benefit'])(
    'keeps store staff out of the benefits catalogue (%s) before any query',
    async (action) => {
      expect(await call(update, { admin: store, body: { action } })).toBe(403);
      expect(fake.queries).toHaveLength(0);
    }
  );

  it('keeps store staff out of access management and export', async () => {
    expect(
      await call(access, { admin: store, body: { action: 'save_admin' } })
    ).toBe(403);
    expect(await call(exportCsv, { method: 'GET', admin: store })).toBe(403);
    expect(fake.queries).toHaveLength(0);
  });
});

describe('redemptions', () => {
  it('store staff redeem for their own store, once, with an active benefit and audit rows', async () => {
    const person = {
      email: 'p@x.co',
      locale: 'es',
      marketing_consent_at: '2026-01-01',
    };
    fake.results = [[{ ...person, benefit: 'Vinilo', store: 'Tienda' }]];
    const body = { action: 'redeem', code, storeId: 99, benefitId: 3 };
    expect(await call(update, { admin: store, body })).toBe(200);
    expect(fake.queries).toHaveLength(1);
    const [q] = fake.queries;
    expect(q.params).toContain(1);
    expect(q.params).not.toContain(99);
    expect(q.params).toContain(3);
    expect(q.text).toMatch(/used_at is null/);
    expect(q.text).toMatch(/and active/);
    expect(q.text).toMatch(/insert into changes/);
    // Receipt, team heads-up, and the news opt-in only now (in person, code from the inbox).
    expect(sent).toEqual(
      expect.arrayContaining([
        ['receipt', 'p@x.co'],
        ['team'],
        ['segment', 'p@x.co'],
      ])
    );
  });

  it('a redemption needs a benefit (no query without one)', async () => {
    const body = { action: 'redeem', code, storeId: 1 };
    expect(await call(update, { admin: store, body })).toBe(422);
    expect(fake.queries).toHaveLength(0);
  });

  it('says why a redemption matched nothing: inactive benefit', async () => {
    fake.results = [[], [{ used_at: null, active: false }]];
    const body = { action: 'redeem', code, benefitId: 3 };
    expect(await call(update, { admin: store, body })).toBe(422);
    expect(sent).toHaveLength(0);
  });

  it.each(['undo_redeem', 'fix_redeem'])(
    "store staff can't %s another store's redemption",
    async (action) => {
      fake.results = [[], [{ used_at: '2026-01-01', used_store_id: 2 }]];
      const body = {
        action,
        code,
        storeId: 99,
        benefitId: 3,
        usedAt: '2026-01-01T00:00:00Z',
      };
      expect(await call(update, { admin: store, body })).toBe(403);
      expect(fake.queries[0].text).toMatch(/used_store_id = \?::int/);
      expect(fake.queries[0].params[1]).toBe(1);
    }
  );

  it("a super admin's undo isn't limited to a store", async () => {
    fake.results = [[{ user_id: 7 }]];
    const body = { action: 'undo_redeem', code };
    expect(await call(update, { admin: sup, body })).toBe(200);
    expect(fake.queries[0].params[1]).toBeNull();
  });
});

describe('benefits catalogue', () => {
  it("a benefit already handed out isn't deleted", async () => {
    fake.results = [[]];
    const body = { action: 'delete_benefit', id: 3 };
    expect(await call(update, { admin: sup, body })).toBe(409);
    expect(fake.queries[0].text).toMatch(/not exists \(select 1 from codes/);
  });
});
