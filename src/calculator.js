/**
 * Credit Installment Calculator - Core Logic
 * Shared between frontend and Node.js test environment
 */

/**
 * Parse and validate all inputs
 * @returns {Object} parsed inputs or throws Error
 */
function parseInput({ harga, dp, tenor, rate, interestType, tiers }) {
  // Handle Indonesian number format: "10.000.000" → 10000000
  // and standard floats like "10000.50"
  function parseMoney(val) {
    // If already a number, return directly (preserves sign for negative detection)
    if (typeof val === 'number') return val;
    const s = String(val).trim();
    // Detect negative sign first
    const negative = s.startsWith('-');
    const abs = negative ? s.slice(1) : s;
    // If it contains dots that are thousand separators (e.g. 10.000.000 or 1.500)
    const dotParts = abs.split('.');
    let result;
    if (dotParts.length > 2) {
      // Multiple dots → all are thousand separators
      result = parseFloat(abs.replace(/\./g, '').replace(/,/g, '.'));
    } else if (dotParts.length === 2 && dotParts[1].length === 3 && !/,/.test(abs)) {
      // Single dot with exactly 3 decimal digits and no comma → thousand separator
      result = parseFloat(abs.replace(/\./g, ''));
    } else {
      // Standard float
      result = parseFloat(abs.replace(/[^0-9.]/g, ''));
    }
    return negative ? -result : result;
  }

  const h = parseMoney(harga);
  const d = parseMoney(dp);
  const t = parseInt(String(tenor), 10);
  const r = parseFloat(String(rate));

  if (isNaN(h) || h <= 0) throw new Error("Harga tidak valid");
  if (isNaN(d) || d < 0) throw new Error("DP tidak valid");
  if (d > h) throw new Error("DP tidak boleh melebihi harga");
  if (isNaN(t) || t <= 0) throw new Error("Tenor tidak valid");
  if (isNaN(r) || r < 0) throw new Error("Suku bunga tidak valid");

  const pokok = h - d;
  if (pokok <= 0) throw new Error("Pokok pinjaman harus lebih dari 0 (DP = Harga)");

  return { harga: h, dp: d, tenor: t, rate: r, interestType, tiers, pokok };
}

/**
 * Calculate flat interest schedule
 * Flat: interest = pokok * rate/100 * tenor/12, divided equally per month
 */
function calculateFlat({ pokok, tenor, rate }) {
  const monthlyPrincipal = pokok / tenor;
  const totalInterest = pokok * (rate / 100) * (tenor / 12);
  const monthlyInterest = totalInterest / tenor;
  const monthlyInstallment = monthlyPrincipal + monthlyInterest;
  const totalPayment = monthlyInstallment * tenor;

  return {
    monthlyInstallment,
    monthlyPrincipal,
    monthlyInterest,
    totalInterest,
    totalPayment,
  };
}

/**
 * Calculate tiered interest schedule
 * Each tier: { from: 1, to: 6, rate: 5 }
 * Interest per month in a tier = remaining_balance * (tier_rate/100/12)
 * Principal = fixed (pokok / tenor)
 */
function calculateTiered({ pokok, tenor, tiers }) {
  if (!tiers || tiers.length === 0) {
    throw new Error("Tier bunga tidak boleh kosong");
  }

  const monthlyPrincipal = pokok / tenor;
  let balance = pokok;
  let totalInterest = 0;

  const schedule = [];

  for (let month = 1; month <= tenor; month++) {
    const tier = tiers.find((t) => month >= t.from && month <= t.to);
    if (!tier) throw new Error(`Tidak ada tier untuk bulan ${month}`);

    const tierRate = parseFloat(tier.rate);
    if (isNaN(tierRate) || tierRate < 0) throw new Error(`Rate tier bulan ${month} tidak valid`);

    const monthlyInterest = balance * (tierRate / 100 / 12);
    const totalInstallment = monthlyPrincipal + monthlyInterest;
    totalInterest += monthlyInterest;

    balance -= monthlyPrincipal;
    if (Math.abs(balance) < 0.01) balance = 0;

    schedule.push({
      month,
      principal: monthlyPrincipal,
      interest: monthlyInterest,
      totalInstallment,
      balance: Math.max(0, balance),
      tierRate,
    });
  }

  const totalPayment = pokok + totalInterest;

  return {
    schedule,
    totalInterest,
    totalPayment,
    monthlyPrincipal,
  };
}

/**
 * Calculate annuity (anuitas/efektif) schedule
 * Standard formula for KPR, KTA, most bank loans
 * cicilan = P × [i(1+i)^n] / [(1+i)^n - 1]  where i = annual_rate/12/100
 * Interest each month = remaining_balance × monthly_rate
 * Principal each month = cicilan - interest (increases over time)
 */
function calculateAnnuity({ pokok, tenor, rate }) {
  const i = rate / 100 / 12; // monthly rate

  let monthlyInstallment;
  if (i === 0) {
    // No interest: equal principal payments
    monthlyInstallment = pokok / tenor;
  } else {
    monthlyInstallment = pokok * (i * Math.pow(1 + i, tenor)) / (Math.pow(1 + i, tenor) - 1);
  }

  let balance = pokok;
  let totalInterest = 0;
  const schedule = [];

  for (let month = 1; month <= tenor; month++) {
    const interest = balance * i;
    let principal = monthlyInstallment - interest;

    // Last month: pay off remaining balance exactly
    if (month === tenor) {
      principal = balance;
      const lastInstallment = principal + interest;
      totalInterest += interest;
      balance = 0;
      schedule.push({ month, principal, interest, totalInstallment: lastInstallment, balance: 0 });
    } else {
      balance -= principal;
      if (Math.abs(balance) < 0.01) balance = 0;
      totalInterest += interest;
      schedule.push({ month, principal, interest, totalInstallment: monthlyInstallment, balance: Math.max(0, balance) });
    }
  }

  return {
    monthlyInstallment,
    totalInterest,
    totalPayment: pokok + totalInterest,
    schedule,
  };
}

/**
 * Generate full amortization schedule for flat interest
 */
function generateFlatSchedule({ pokok, tenor, rate }) {
  const { monthlyPrincipal, monthlyInterest, monthlyInstallment } = calculateFlat({
    pokok,
    tenor,
    rate,
  });

  let balance = pokok;
  const schedule = [];

  for (let month = 1; month <= tenor; month++) {
    balance -= monthlyPrincipal;
    if (Math.abs(balance) < 0.01) balance = 0;

    schedule.push({
      month,
      principal: monthlyPrincipal,
      interest: monthlyInterest,
      totalInstallment: monthlyInstallment,
      balance: Math.max(0, balance),
    });
  }

  return schedule;
}

/**
 * Tiered Anuitas: each tier recomputes a fixed cicilan from remaining balance
 * using remaining months as n. Interest always from sisa pokok.
 */
function calculateTieredAnnuity({ pokok, tenor, tiers }) {
  if (!tiers || tiers.length === 0) throw new Error("Tier bunga tidak boleh kosong");
  const sorted = [...tiers].sort((a, b) => a.from - b.from);
  let balance = pokok;
  let totalInterest = 0;
  const schedule = [];

  for (const tier of sorted) {
    const tierRate = parseFloat(tier.rate);
    if (isNaN(tierRate) || tierRate < 0) throw new Error(`Rate tier tidak valid`);
    const i = tierRate / 100 / 12;
    const remainingMonths = tenor - tier.from + 1;

    let cicilan;
    if (i === 0) {
      cicilan = balance / remainingMonths;
    } else {
      cicilan = balance * (i * Math.pow(1 + i, remainingMonths)) / (Math.pow(1 + i, remainingMonths) - 1);
    }

    for (let m = tier.from; m <= tier.to; m++) {
      const interest = balance * i;
      let principal = cicilan - interest;
      if (m === tenor) principal = balance;
      balance -= principal;
      if (Math.abs(balance) < 0.01) balance = 0;
      totalInterest += interest;
      schedule.push({
        month: m, principal, interest,
        totalInstallment: principal + interest,
        balance: Math.max(0, balance), tierRate,
      });
    }
  }

  return { schedule, totalInterest, totalPayment: pokok + totalInterest };
}

/**
 * Generate full schedule based on interest type
 */
function generateSchedule({ pokok, tenor, rate, interestType, tiers }) {
  if (interestType === "tiered-biasa")   return calculateTiered({ pokok, tenor, tiers }).schedule;
  if (interestType === "tiered-anuitas") return calculateTieredAnnuity({ pokok, tenor, tiers }).schedule;
  if (interestType === "flat-anuitas")   return calculateAnnuity({ pokok, tenor, rate }).schedule;
  return generateFlatSchedule({ pokok, tenor, rate }); // flat-biasa default
}

/**
 * Main calculation entry point
 */
function calculate(rawInput) {
  const input = parseInput(rawInput);
  const { pokok, tenor, rate, interestType, tiers } = input;

  if (interestType === "tiered-biasa") {
    const result = calculateTiered({ pokok, tenor, tiers });
    return { ...input, ...result, monthlyInstallment: result.schedule[0].totalInstallment };
  }
  if (interestType === "tiered-anuitas") {
    const result = calculateTieredAnnuity({ pokok, tenor, tiers });
    return { ...input, ...result, monthlyInstallment: result.schedule[0].totalInstallment };
  }
  if (interestType === "flat-anuitas") {
    const result = calculateAnnuity({ pokok, tenor, rate });
    return { ...input, ...result };
  }
  // flat-biasa (default)
  const flat = calculateFlat({ pokok, tenor, rate });
  const schedule = generateFlatSchedule({ pokok, tenor, rate });
  return { ...input, ...flat, schedule };
}

// Export for Node.js (tests) — ignored in browser
if (typeof module !== "undefined" && module.exports) {
  module.exports = { parseInput, calculateFlat, calculateAnnuity, calculateTiered, calculateTieredAnnuity, generateSchedule, calculate };
}
