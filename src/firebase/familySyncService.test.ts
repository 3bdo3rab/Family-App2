import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeIncomingDomainPayload,
  sanitizePayloadForFirestore
} from './familySyncService';

describe('sanitizePayloadForFirestore', () => {
  it('preserves boolean true and false', () => {
    const input = { done: true, isDeleted: false, nested: { read: true, isPinned: false } };
    const out = sanitizePayloadForFirestore(input) as typeof input;
    assert.strictEqual(out.done, true);
    assert.strictEqual(out.isDeleted, false);
    assert.strictEqual(out.nested.read, true);
    assert.strictEqual(out.nested.isPinned, false);
  });

  it('preserves valid numbers including 0, negative, and decimals', () => {
    const input = { zero: 0, negative: -42, decimal: 12.75, negDecimal: -0.5 };
    const out = sanitizePayloadForFirestore(input) as typeof input;
    assert.strictEqual(out.zero, 0);
    assert.strictEqual(out.negative, -42);
    assert.strictEqual(out.decimal, 12.75);
    assert.strictEqual(out.negDecimal, -0.5);
  });

  it('converts NaN and Infinity/-Infinity to 0', () => {
    const input = { a: Number.NaN, b: Number.POSITIVE_INFINITY, c: Number.NEGATIVE_INFINITY };
    const out = sanitizePayloadForFirestore(input) as typeof input;
    assert.strictEqual(out.a, 0);
    assert.strictEqual(out.b, 0);
    assert.strictEqual(out.c, 0);
  });

  it('omits undefined object properties and undefined array items', () => {
    const input = { keep: 'ok', drop: undefined, arr: [1, undefined, 'two'] };
    const out = sanitizePayloadForFirestore(input) as Record<string, unknown>;
    assert.strictEqual('drop' in out, false);
    assert.strictEqual(out.keep, 'ok');
    assert.deepEqual(out.arr, [1, 'two']);
  });

  it('strips oversized data: strings and oversized photo/audioData fields', () => {
    const hugeDataUrl = `data:image/png;base64,${'A'.repeat(121000)}`;
    const smallDataUrl = 'data:image/png;base64,AAAA';
    const input = {
      photo: hugeDataUrl,
      audioData: hugeDataUrl,
      inlineData: hugeDataUrl,
      smallPhoto: smallDataUrl
    };
    const out = sanitizePayloadForFirestore(input) as Record<string, unknown>;
    assert.strictEqual('photo' in out, false);
    assert.strictEqual('audioData' in out, false);
    assert.strictEqual(out.inlineData, '');
    assert.strictEqual(out.smallPhoto, smallDataUrl);
  });

  it('truncates arrays longer than 400 elements to 400', () => {
    const arr = Array.from({ length: 450 }, (_, idx) => idx);
    const out = sanitizePayloadForFirestore(arr) as number[];
    assert.strictEqual(out.length, 400);
    assert.strictEqual(out[0], 0);
    assert.strictEqual(out[399], 399);
  });
});

describe('normalizeIncomingDomainPayload', () => {
  it('converts legacy 0/1 to false/true for known boolean fields without touching real numbers', () => {
    const out = normalizeIncomingDomainPayload('shopping_kitchen', {
      shopping: [
        { id: '1', name: 'حليب', done: 1, isDeleted: 0, priceNewSyp: 1, quantityValue: 0 }
      ],
      weeklyMealPlan: {
        sat: { source: 'mine', title: 'كبسة', cooked: 1 }
      }
    });
    const shopping = out.shopping as Array<Record<string, unknown>>;
    assert.strictEqual(shopping[0].done, true);
    assert.strictEqual(shopping[0].isDeleted, false);
    assert.strictEqual(shopping[0].priceNewSyp, 1);
    assert.strictEqual(shopping[0].quantityValue, 0);
    const plan = out.weeklyMealPlan as Record<string, Record<string, unknown>>;
    assert.strictEqual(plan.sat.cooked, true);
  });

  it('normalizes finance, family_home, calendar_health, and activity boolean fields only', () => {
    const finance = normalizeIncomingDomainPayload('finance', {
      expenses: [{ id: 'e1', amount: 1, isRecurring: 1 }],
      monthlyBudgetCap: 1
    });
    assert.strictEqual((finance.expenses as Array<Record<string, unknown>>)[0].isRecurring, true);
    assert.strictEqual((finance.expenses as Array<Record<string, unknown>>)[0].amount, 1);
    assert.strictEqual(finance.monthlyBudgetCap, 1);

    const family = normalizeIncomingDomainPayload('family_home', {
      members: [{ id: 'm1', hasAccount: 0 }],
      users: [{ id: 'u1', isCurrent: 1 }]
    });
    assert.strictEqual((family.members as Array<Record<string, unknown>>)[0].hasAccount, false);
    assert.strictEqual((family.users as Array<Record<string, unknown>>)[0].isCurrent, true);

    const cal = normalizeIncomingDomainPayload('calendar_health', {
      events: [{ id: 'ev1', completed: 1 }],
      vaccines: [{ id: 'v1', completed: 0, recommendedMonth: 1 }],
      wirds: [{ id: 'w1', done: 1, count: 1 }]
    });
    assert.strictEqual((cal.events as Array<Record<string, unknown>>)[0].completed, true);
    assert.strictEqual((cal.vaccines as Array<Record<string, unknown>>)[0].completed, false);
    assert.strictEqual((cal.vaccines as Array<Record<string, unknown>>)[0].recommendedMonth, 1);
    assert.strictEqual((cal.wirds as Array<Record<string, unknown>>)[0].done, true);
    assert.strictEqual((cal.wirds as Array<Record<string, unknown>>)[0].count, 1);

    const activity = normalizeIncomingDomainPayload('activity', {
      notifications: [{ id: 'n1', read: 0 }],
      chatMessages: [{ id: 'c1', isPinned: 1 }]
    });
    assert.strictEqual((activity.notifications as Array<Record<string, unknown>>)[0].read, false);
    assert.strictEqual((activity.chatMessages as Array<Record<string, unknown>>)[0].isPinned, true);
  });
});
