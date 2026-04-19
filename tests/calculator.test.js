/**
 * Credit Calculator - Unit Tests
 * Run: npm test
 */

const {
  parseInput,
  calculateFlat,
  calculateAnnuity,
  calculateTiered,
  calculateTieredAnnuity,
  generateSchedule,
  calculate,
} = require('../src/calculator');

// ─── Helpers ─────────────────────────────────────────────────────────────────
const round2 = (n) => Math.round(n * 100) / 100;
const roundAll = (obj) =>
  Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, typeof v === 'number' ? round2(v) : v]));

// ─── parseInput ───────────────────────────────────────────────────────────────
describe('parseInput()', () => {
  test('valid flat input parses correctly', () => {
    const result = parseInput({ harga: 10000000, dp: 2000000, tenor: 12, rate: 12, interestType: 'flat-biasa', tiers: [] });
    expect(result.harga).toBe(10000000);
    expect(result.dp).toBe(2000000);
    expect(result.pokok).toBe(8000000);
    expect(result.tenor).toBe(12);
    expect(result.rate).toBe(12);
  });

  test('accepts string currency values', () => {
    const result = parseInput({ harga: '10.000.000', dp: '2.000.000', tenor: 12, rate: 12, interestType: 'flat-biasa', tiers: [] });
    expect(result.harga).toBe(10000000);
    expect(result.pokok).toBe(8000000);
  });

  test('throws on harga = 0', () => {
    expect(() => parseInput({ harga: 0, dp: 0, tenor: 12, rate: 10, interestType: 'flat-biasa', tiers: [] }))
      .toThrow('Harga tidak valid');
  });

  test('throws on harga < 0', () => {
    expect(() => parseInput({ harga: -1000, dp: 0, tenor: 12, rate: 10, interestType: 'flat-biasa', tiers: [] }))
      .toThrow('Harga tidak valid');
  });

  test('throws on dp > harga', () => {
    expect(() => parseInput({ harga: 5000000, dp: 6000000, tenor: 12, rate: 10, interestType: 'flat-biasa', tiers: [] }))
      .toThrow('DP tidak boleh melebihi harga');
  });

  test('throws on dp = harga (pokok = 0)', () => {
    expect(() => parseInput({ harga: 5000000, dp: 5000000, tenor: 12, rate: 10, interestType: 'flat-biasa', tiers: [] }))
      .toThrow('Pokok pinjaman harus lebih dari 0');
  });

  test('throws on tenor = 0', () => {
    expect(() => parseInput({ harga: 5000000, dp: 1000000, tenor: 0, rate: 10, interestType: 'flat-biasa', tiers: [] }))
      .toThrow('Tenor tidak valid');
  });

  test('throws on negative rate', () => {
    expect(() => parseInput({ harga: 5000000, dp: 1000000, tenor: 12, rate: -1, interestType: 'flat-biasa', tiers: [] }))
      .toThrow('Suku bunga tidak valid');
  });

  test('allows dp = 0', () => {
    const r = parseInput({ harga: 5000000, dp: 0, tenor: 12, rate: 10, interestType: 'flat-biasa', tiers: [] });
    expect(r.pokok).toBe(5000000);
  });

  test('allows rate = 0', () => {
    const r = parseInput({ harga: 5000000, dp: 1000000, tenor: 12, rate: 0, interestType: 'flat-biasa', tiers: [] });
    expect(r.rate).toBe(0);
  });
});

// ─── calculateAnnuity ─────────────────────────────────────────────────────────
describe('calculateAnnuity()', () => {
  test('real KPR case: Rp 655,334,310 · 240 months · 3.47%/yr ≈ Rp 3,790,580', () => {
    const result = calculateAnnuity({ pokok: 655334310, tenor: 240, rate: 3.47 });
    // Real cicilan 3,832,000 — difference is bank insurance (~41k), formula result ~3,790,580
    expect(round2(result.monthlyInstallment)).toBeCloseTo(3790580, -2); // within Rp 100
  });

  test('monthly installment is fixed (same every month except last)', () => {
    const result = calculateAnnuity({ pokok: 12000000, tenor: 24, rate: 12 });
    const installments = result.schedule.slice(0, -1).map(r => round2(r.totalInstallment));
    const unique = [...new Set(installments)];
    expect(unique.length).toBe(1);
  });

  test('interest decreases each month (reducing balance)', () => {
    const result = calculateAnnuity({ pokok: 12000000, tenor: 24, rate: 12 });
    for (let i = 1; i < result.schedule.length - 1; i++) {
      expect(result.schedule[i].interest).toBeLessThan(result.schedule[i-1].interest);
    }
  });

  test('principal portion increases each month', () => {
    const result = calculateAnnuity({ pokok: 12000000, tenor: 24, rate: 12 });
    for (let i = 1; i < result.schedule.length - 1; i++) {
      expect(result.schedule[i].principal).toBeGreaterThan(result.schedule[i-1].principal);
    }
  });

  test('balance reaches 0 at end', () => {
    const result = calculateAnnuity({ pokok: 50000000, tenor: 60, rate: 9 });
    expect(result.schedule[59].balance).toBeCloseTo(0, 0);
  });

  test('totalPayment = pokok + totalInterest', () => {
    const result = calculateAnnuity({ pokok: 10000000, tenor: 12, rate: 6 });
    expect(round2(result.totalPayment)).toBeCloseTo(round2(10000000 + result.totalInterest), 1);
  });

  test('0% rate → equal installments, 0 interest', () => {
    const result = calculateAnnuity({ pokok: 6000000, tenor: 6, rate: 0 });
    expect(result.totalInterest).toBeCloseTo(0, 1);
    expect(round2(result.monthlyInstallment)).toBeCloseTo(1000000, 0);
  });

  test('annuity cicilan is always lower than flat for same inputs', () => {
    const flat = calculateFlat({ pokok: 10000000, tenor: 24, rate: 10 });
    const annuity = calculateAnnuity({ pokok: 10000000, tenor: 24, rate: 10 });
    expect(annuity.monthlyInstallment).toBeLessThan(flat.monthlyInstallment);
  });

  test('annuity total interest is lower than flat (bank charges less total)', () => {
    const flat = calculateFlat({ pokok: 10000000, tenor: 24, rate: 10 });
    const annuity = calculateAnnuity({ pokok: 10000000, tenor: 24, rate: 10 });
    expect(annuity.totalInterest).toBeLessThan(flat.totalInterest);
  });

  test('schedule has correct length', () => {
    const result = calculateAnnuity({ pokok: 100000000, tenor: 120, rate: 7 });
    expect(result.schedule).toHaveLength(120);
  });
});

// ─── calculateFlat ────────────────────────────────────────────────────────────
describe('calculateFlat()', () => {
  test('normal case: Rp 8,000,000 · 12 months · 12%/yr', () => {
    const result = calculateFlat({ pokok: 8000000, tenor: 12, rate: 12 });
    // monthlyPrincipal = 8,000,000 / 12 = 666,666.67
    // totalInterest    = 8,000,000 * 12% * 1yr = 960,000
    // monthlyInterest  = 960,000 / 12 = 80,000
    // monthlyInstallment = 746,666.67
    expect(round2(result.monthlyPrincipal)).toBeCloseTo(666666.67, 0);
    expect(round2(result.monthlyInterest)).toBeCloseTo(80000, 0);
    expect(round2(result.monthlyInstallment)).toBeCloseTo(746666.67, 0);
    expect(round2(result.totalInterest)).toBeCloseTo(960000, 0);
    expect(round2(result.totalPayment)).toBeCloseTo(8960000, 0);
  });

  test('edge case: 0% interest rate', () => {
    const result = calculateFlat({ pokok: 6000000, tenor: 12, rate: 0 });
    expect(result.monthlyInterest).toBe(0);
    expect(result.totalInterest).toBe(0);
    expect(round2(result.monthlyInstallment)).toBeCloseTo(500000, 0);
    expect(round2(result.totalPayment)).toBe(6000000);
  });

  test('installment × tenor ≈ totalPayment (float tolerance)', () => {
    const result = calculateFlat({ pokok: 5000000, tenor: 9, rate: 7.5 });
    expect(Math.abs(result.monthlyInstallment * 9 - result.totalPayment)).toBeLessThan(1);
  });

  test('totalPayment = pokok + totalInterest', () => {
    const result = calculateFlat({ pokok: 12000000, tenor: 24, rate: 10 });
    expect(round2(result.totalPayment)).toBeCloseTo(round2(result.totalInterest + 12000000), 1);
  });

  test('high value: Rp 100,000,000 · 36 months · 8%/yr', () => {
    const result = calculateFlat({ pokok: 100000000, tenor: 36, rate: 8 });
    // totalInterest = 100,000,000 * 0.08 * 3 = 24,000,000
    expect(round2(result.totalInterest)).toBeCloseTo(24000000, 0);
    expect(round2(result.totalPayment)).toBeCloseTo(124000000, 0);
  });
});

// ─── calculateTiered ─────────────────────────────────────────────────────────
describe('calculateTiered()', () => {
  const DEFAULT_TIERS = [
    { from: 1, to: 6, rate: 12 },
    { from: 7, to: 12, rate: 6 },
  ];

  test('returns schedule with correct length', () => {
    const result = calculateTiered({ pokok: 6000000, tenor: 12, tiers: DEFAULT_TIERS });
    expect(result.schedule).toHaveLength(12);
  });

  test('each row has required fields', () => {
    const result = calculateTiered({ pokok: 6000000, tenor: 12, tiers: DEFAULT_TIERS });
    result.schedule.forEach((row) => {
      expect(row).toHaveProperty('month');
      expect(row).toHaveProperty('principal');
      expect(row).toHaveProperty('interest');
      expect(row).toHaveProperty('totalInstallment');
      expect(row).toHaveProperty('balance');
      expect(row).toHaveProperty('tierRate');
    });
  });

  test('months 1–6 use 12%/yr, months 7–12 use 6%/yr', () => {
    const result = calculateTiered({ pokok: 6000000, tenor: 12, tiers: DEFAULT_TIERS });
    const m1 = result.schedule[0];
    const m7 = result.schedule[6];
    expect(m1.tierRate).toBe(12);
    expect(m7.tierRate).toBe(6);
  });

  test('tier switching: interest should be lower after rate decrease', () => {
    const result = calculateTiered({ pokok: 6000000, tenor: 12, tiers: DEFAULT_TIERS });
    const avgInterestFirst6 = result.schedule.slice(0, 6).reduce((s, r) => s + r.interest, 0) / 6;
    const avgInterestLast6 = result.schedule.slice(6, 12).reduce((s, r) => s + r.interest, 0) / 6;
    expect(avgInterestFirst6).toBeGreaterThan(avgInterestLast6);
  });

  test('principal is fixed every month', () => {
    const result = calculateTiered({ pokok: 6000000, tenor: 12, tiers: DEFAULT_TIERS });
    const principals = result.schedule.map((r) => round2(r.principal));
    const unique = [...new Set(principals)];
    expect(unique).toHaveLength(1);
    expect(unique[0]).toBeCloseTo(500000, 0);
  });

  test('balance reaches 0 at end', () => {
    const result = calculateTiered({ pokok: 6000000, tenor: 12, tiers: DEFAULT_TIERS });
    const lastBalance = result.schedule[11].balance;
    expect(Math.abs(lastBalance)).toBeLessThan(1);
  });

  test('totalPayment = pokok + totalInterest', () => {
    const result = calculateTiered({ pokok: 6000000, tenor: 12, tiers: DEFAULT_TIERS });
    expect(round2(result.totalPayment)).toBeCloseTo(round2(6000000 + result.totalInterest), 1);
  });

  test('edge: 0% rate tier gives 0 interest', () => {
    const tiers = [{ from: 1, to: 6, rate: 0 }];
    const result = calculateTiered({ pokok: 3000000, tenor: 6, tiers });
    result.schedule.forEach((row) => {
      expect(row.interest).toBeCloseTo(0, 5);
    });
  });

  test('throws on missing tiers', () => {
    expect(() => calculateTiered({ pokok: 5000000, tenor: 12, tiers: [] })).toThrow();
  });

  test('throws when month not covered by any tier', () => {
    const tiers = [{ from: 1, to: 6, rate: 8 }]; // only covers 1-6
    expect(() => calculateTiered({ pokok: 5000000, tenor: 12, tiers })).toThrow(/Tidak ada tier untuk bulan/);
  });

  test('three-tier scenario', () => {
    const tiers = [
      { from: 1, to: 12, rate: 8 },
      { from: 13, to: 24, rate: 6 },
      { from: 25, to: 36, rate: 4 },
    ];
    const result = calculateTiered({ pokok: 36000000, tenor: 36, tiers });
    expect(result.schedule).toHaveLength(36);
    expect(result.schedule[0].tierRate).toBe(8);
    expect(result.schedule[12].tierRate).toBe(6);
    expect(result.schedule[24].tierRate).toBe(4);
    expect(result.schedule[35].balance).toBeCloseTo(0, 0);
  });
});

// ─── calculateTieredAnnuity ───────────────────────────────────────────────────
describe('calculateTieredAnnuity()', () => {
  const TIERS = [
    { from: 1, to: 24, rate: 5 },
    { from: 25, to: 60, rate: 8 },
  ];

  test('schedule has correct length', () => {
    const r = calculateTieredAnnuity({ pokok: 60000000, tenor: 60, tiers: TIERS });
    expect(r.schedule).toHaveLength(60);
  });

  test('each row has required fields', () => {
    const r = calculateTieredAnnuity({ pokok: 60000000, tenor: 60, tiers: TIERS });
    r.schedule.forEach(row => {
      expect(row).toHaveProperty('month');
      expect(row).toHaveProperty('principal');
      expect(row).toHaveProperty('interest');
      expect(row).toHaveProperty('totalInstallment');
      expect(row).toHaveProperty('balance');
      expect(row).toHaveProperty('tierRate');
    });
  });

  test('balance reaches 0 at end', () => {
    const r = calculateTieredAnnuity({ pokok: 60000000, tenor: 60, tiers: TIERS });
    expect(r.schedule[59].balance).toBeCloseTo(0, 0);
  });

  test('totalPayment = pokok + totalInterest', () => {
    const r = calculateTieredAnnuity({ pokok: 60000000, tenor: 60, tiers: TIERS });
    expect(round2(r.totalPayment)).toBeCloseTo(round2(60000000 + r.totalInterest), 1);
  });

  test('cicilan within tier-1 is fixed', () => {
    const r = calculateTieredAnnuity({ pokok: 60000000, tenor: 60, tiers: TIERS });
    const tier1 = r.schedule.slice(0, 24).map(row => round2(row.totalInstallment));
    const unique = [...new Set(tier1)];
    expect(unique.length).toBe(1);
  });

  test('cicilan within tier-2 is fixed', () => {
    const r = calculateTieredAnnuity({ pokok: 60000000, tenor: 60, tiers: TIERS });
    // last month may differ slightly
    const tier2 = r.schedule.slice(24, 59).map(row => round2(row.totalInstallment));
    const unique = [...new Set(tier2)];
    expect(unique.length).toBe(1);
  });

  test('cicilan changes when tier switches', () => {
    const r = calculateTieredAnnuity({ pokok: 60000000, tenor: 60, tiers: TIERS });
    const lastTier1 = round2(r.schedule[23].totalInstallment);
    const firstTier2 = round2(r.schedule[24].totalInstallment);
    expect(firstTier2).not.toBe(lastTier1);
  });

  test('interest decreases within each tier', () => {
    const r = calculateTieredAnnuity({ pokok: 60000000, tenor: 60, tiers: TIERS });
    for (let i = 1; i < 23; i++) {
      expect(r.schedule[i].interest).toBeLessThan(r.schedule[i-1].interest);
    }
  });

  test('0% rate tier gives 0 interest', () => {
    const tiers = [{ from: 1, to: 12, rate: 0 }];
    const r = calculateTieredAnnuity({ pokok: 12000000, tenor: 12, tiers });
    r.schedule.forEach(row => expect(row.interest).toBeCloseTo(0, 4));
  });

  test('throws on empty tiers', () => {
    expect(() => calculateTieredAnnuity({ pokok: 5000000, tenor: 12, tiers: [] })).toThrow();
  });

  test('3-tier KPR scenario: 240 months, balance reaches 0', () => {
    const tiers = [
      { from: 1,  to: 24,  rate: 5  },
      { from: 25, to: 60,  rate: 7  },
      { from: 61, to: 240, rate: 10 },
    ];
    const r = calculateTieredAnnuity({ pokok: 400000000, tenor: 240, tiers });
    expect(r.schedule).toHaveLength(240);
    expect(r.schedule[239].balance).toBeCloseTo(0, 0);
    expect(r.totalInterest).toBeGreaterThan(0);
  });

  test('tiered-anuitas totalInterest is positive and totalPayment = pokok + totalInterest', () => {
    const tieredAnuitas = calculateTieredAnnuity({ pokok: 60000000, tenor: 60, tiers: TIERS });
    expect(tieredAnuitas.totalInterest).toBeGreaterThan(0);
    expect(round2(tieredAnuitas.totalPayment)).toBeCloseTo(round2(60000000 + tieredAnuitas.totalInterest), 1);
  });
});

// ─── generateSchedule ─────────────────────────────────────────────────────────
describe('generateSchedule()', () => {
  test('flat: produces correct number of months', () => {
    const schedule = generateSchedule({ pokok: 10000000, tenor: 12, rate: 10, interestType: 'flat-biasa', tiers: [] });
    expect(schedule).toHaveLength(12);
  });

  test('flat: month numbers are sequential', () => {
    const schedule = generateSchedule({ pokok: 10000000, tenor: 24, rate: 10, interestType: 'flat-biasa', tiers: [] });
    schedule.forEach((row, i) => {
      expect(row.month).toBe(i + 1);
    });
  });

  test('flat: last balance is 0', () => {
    const schedule = generateSchedule({ pokok: 10000000, tenor: 12, rate: 10, interestType: 'flat-biasa', tiers: [] });
    expect(schedule[11].balance).toBeCloseTo(0, 0);
  });

  test('tiered: produces schedule via generateSchedule dispatch', () => {
    const tiers = [{ from: 1, to: 6, rate: 8 }];
    const schedule = generateSchedule({ pokok: 3000000, tenor: 6, rate: 0, interestType: 'tiered-biasa', tiers });
    expect(schedule).toHaveLength(6);
    expect(schedule[0]).toHaveProperty('tierRate');
  });

  test('tiered-anuitas: dispatch works, schedule has tierRate field', () => {
    const tiers = [{ from: 1, to: 12, rate: 7 }];
    const schedule = generateSchedule({ pokok: 12000000, tenor: 12, rate: 0, interestType: 'tiered-anuitas', tiers });
    expect(schedule).toHaveLength(12);
    expect(schedule[0]).toHaveProperty('tierRate', 7);
    expect(schedule[11].balance).toBeCloseTo(0, 0);
  });

  test('flat: total principal sums to pokok', () => {
    const pokok = 9000000;
    const schedule = generateSchedule({ pokok, tenor: 9, rate: 5, interestType: 'flat-biasa', tiers: [] });
    const totalPrincipal = schedule.reduce((s, r) => s + r.principal, 0);
    expect(Math.abs(totalPrincipal - pokok)).toBeLessThan(1);
  });
});

// ─── calculate (integration) ──────────────────────────────────────────────────
describe('calculate() integration', () => {
  test('tiered-anuitas: full calculation result shape', () => {
    const result = calculate({
      harga: 60000000, dp: 0, tenor: 60, rate: 0,
      interestType: 'tiered-anuitas',
      tiers: [{ from: 1, to: 24, rate: 5 }, { from: 25, to: 60, rate: 8 }],
    });
    expect(result.interestType).toBe('tiered-anuitas');
    expect(result.schedule).toHaveLength(60);
    expect(result.schedule[59].balance).toBeCloseTo(0, 0);
    expect(result).toHaveProperty('totalInterest');
    expect(result).toHaveProperty('totalPayment');
  });

  test('annuity: real KPR scenario — matches user reported case', () => {
    const result = calculate({
      harga: 655334310, dp: 0, tenor: 240, rate: 3.47,
      interestType: 'flat-anuitas', tiers: [],
    });
    expect(result.interestType).toBe('flat-anuitas');
    expect(result.schedule).toHaveLength(240);
    // Cicilan ≈ 3,790,580 (real 3,832,000 includes ~41k bank insurance)
    expect(result.monthlyInstallment).toBeCloseTo(3790580, -2);
    expect(result.schedule[239].balance).toBeCloseTo(0, 0);
  });

  test('flat: full calculation result shape', () => {
    const result = calculate({
      harga: 10000000, dp: 2000000, tenor: 12, rate: 12, interestType: 'flat-biasa', tiers: [],
    });
    expect(result).toHaveProperty('harga', 10000000);
    expect(result).toHaveProperty('dp', 2000000);
    expect(result).toHaveProperty('pokok', 8000000);
    expect(result).toHaveProperty('monthlyInstallment');
    expect(result).toHaveProperty('totalInterest');
    expect(result).toHaveProperty('totalPayment');
    expect(result).toHaveProperty('schedule');
    expect(result.schedule).toHaveLength(12);
    expect(result.interestType).toBe('flat-biasa');
  });

  test('tiered: full calculation result shape', () => {
    const result = calculate({
      harga: 12000000, dp: 2000000, tenor: 12, rate: 0,
      interestType: 'tiered-biasa',
      tiers: [{ from: 1, to: 6, rate: 10 }, { from: 7, to: 12, rate: 5 }],
    });
    expect(result).toHaveProperty('schedule');
    expect(result.schedule).toHaveLength(12);
    expect(result.interestType).toBe('tiered-biasa');
    expect(result).toHaveProperty('totalInterest');
    expect(result).toHaveProperty('totalPayment');
  });

  test('edge: 0% flat interest — no interest charged', () => {
    const result = calculate({ harga: 6000000, dp: 0, tenor: 6, rate: 0, interestType: 'flat-biasa', tiers: [] });
    expect(result.totalInterest).toBe(0);
    expect(result.totalPayment).toBe(6000000);
    expect(round2(result.monthlyInstallment)).toBe(1000000);
  });

  test('edge: DP = Harga throws error', () => {
    expect(() => calculate({ harga: 5000000, dp: 5000000, tenor: 12, rate: 10, interestType: 'flat-biasa', tiers: [] }))
      .toThrow();
  });

  test('edge: DP > Harga throws error', () => {
    expect(() => calculate({ harga: 5000000, dp: 6000000, tenor: 12, rate: 10, interestType: 'flat-biasa', tiers: [] }))
      .toThrow('DP tidak boleh melebihi harga');
  });

  test('edge: NaN harga throws error', () => {
    expect(() => calculate({ harga: NaN, dp: 0, tenor: 12, rate: 10, interestType: 'flat-biasa', tiers: [] }))
      .toThrow();
  });

  test('scenario: Motor cash installment — Rp 15jt, DP 3jt, 24bln, 12%', () => {
    const result = calculate({ harga: 15000000, dp: 3000000, tenor: 24, rate: 12, interestType: 'flat-biasa', tiers: [] });
    expect(result.pokok).toBe(12000000);
    // monthlyPrincipal = 12,000,000 / 24 = 500,000
    // totalInterest = 12,000,000 × 12% × 2yr = 2,880,000
    // monthlyInterest = 2,880,000 / 24 = 120,000
    // monthlyInstallment = 620,000
    expect(round2(result.monthlyInstallment)).toBeCloseTo(620000, 0);
    expect(round2(result.totalInterest)).toBeCloseTo(2880000, 0);
    expect(round2(result.totalPayment)).toBeCloseTo(14880000, 0);
  });

  test('scenario: Gadget 0% interest, 12 months, DP 1jt', () => {
    const result = calculate({ harga: 8000000, dp: 1000000, tenor: 12, rate: 0, interestType: 'flat-biasa', tiers: [] });
    expect(result.pokok).toBe(7000000);
    expect(result.totalInterest).toBe(0);
    expect(round2(result.monthlyInstallment)).toBeCloseTo(583333.33, 0);
    expect(round2(result.totalPayment)).toBe(7000000);
  });

  test('scenario: KPR tiered — 120 months', () => {
    const result = calculate({
      harga: 500000000, dp: 100000000, tenor: 120, rate: 0,
      interestType: 'tiered-biasa',
      tiers: [
        { from: 1, to: 24, rate: 6 },
        { from: 25, to: 60, rate: 8 },
        { from: 61, to: 120, rate: 10 },
      ],
    });
    expect(result.schedule).toHaveLength(120);
    expect(result.pokok).toBe(400000000);
    expect(result.schedule[0].tierRate).toBe(6);
    expect(result.schedule[24].tierRate).toBe(8);
    expect(result.schedule[60].tierRate).toBe(10);
    expect(result.schedule[119].balance).toBeCloseTo(0, 0);
    expect(result.totalInterest).toBeGreaterThan(0);
  });
});

// ─── Edge cases & boundary ────────────────────────────────────────────────────
describe('Edge cases & boundary conditions', () => {
  test('tenor = 1 month', () => {
    const result = calculate({ harga: 1000000, dp: 0, tenor: 1, rate: 12, interestType: 'flat-biasa', tiers: [] });
    expect(result.schedule).toHaveLength(1);
    expect(result.schedule[0].balance).toBeCloseTo(0, 0);
    // Total interest = 1,000,000 * 12% * (1/12) = 10,000
    expect(round2(result.totalInterest)).toBeCloseTo(10000, 0);
  });

  test('very large pokok does not cause NaN', () => {
    const result = calculate({ harga: 10000000000, dp: 0, tenor: 360, rate: 5, interestType: 'flat-biasa', tiers: [] });
    expect(isNaN(result.monthlyInstallment)).toBe(false);
    expect(isNaN(result.totalInterest)).toBe(false);
  });

  test('flat: balance is strictly non-negative', () => {
    const result = calculate({ harga: 7777777, dp: 0, tenor: 7, rate: 5, interestType: 'flat-biasa', tiers: [] });
    result.schedule.forEach(row => {
      expect(row.balance).toBeGreaterThanOrEqual(0);
    });
  });

  test('tiered: balance is strictly non-negative', () => {
    const result = calculate({
      harga: 9999999, dp: 999999, tenor: 9, rate: 0,
      interestType: 'tiered-biasa',
      tiers: [{ from: 1, to: 9, rate: 7 }],
    });
    result.schedule.forEach(row => {
      expect(row.balance).toBeGreaterThanOrEqual(0);
    });
  });

  test('totalInterest is always >= 0', () => {
    const result = calculate({ harga: 5000000, dp: 0, tenor: 12, rate: 0, interestType: 'flat-biasa', tiers: [] });
    expect(result.totalInterest).toBeGreaterThanOrEqual(0);
  });
});
