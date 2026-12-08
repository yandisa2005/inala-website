"use strict";
// PLACEHOLDER RATES (CAD). Replace with Inala's real pricing.
// This file is the single source of truth: the server calculates every saved quote,
// and the browser reads these values from /api/config for the live estimate.
const RATES = {
  "Nylon": 0.30,
  "Polyester": 0.28,
  "Wool": 0.45,
  "Olefin (polypropylene)": 0.27,
  "Berber": 0.35,
  "Not sure": 0.32
};

const EXTRAS = [
  { id: "stain", label: "Stain treatment", price: 30 },
  { id: "pet", label: "Pet odour treatment", price: 45 },
  { id: "stairs", label: "Stairs (one flight)", price: 40 },
  { id: "furn", label: "Furniture moving", price: 35 }
];
const MIN_CHARGE = 99;

function round2(n) { return Math.round(n * 100) / 100; }

function priceQuote(sqft, carpetType, extraIds) {
  const sq = Number(sqft);
  if (!Number.isFinite(sq) || sq < 1 || sq > 20000) {
    return { error: "Enter an area between 1 and 20,000 square feet." };
  }
  if (typeof carpetType !== "string" || !Object.prototype.hasOwnProperty.call(RATES, carpetType)) {
    return { error: "Choose a carpet type." };
  }
  const ids = Array.isArray(extraIds) ? extraIds : [];
  const chosen = EXTRAS.filter((e) => ids.includes(e.id));
  const base = round2(sq * RATES[carpetType]);
  const extrasTotal = chosen.reduce((s, e) => s + e.price, 0);
  const subtotal = base + extrasTotal;
  return {
    sqft: sq,
    carpetType,
    extraIds: chosen.map((e) => e.id),
    extras: chosen.map((e) => e.label),
    base,
    extrasTotal,
    minApplied: subtotal < MIN_CHARGE,
    total: round2(Math.max(subtotal, MIN_CHARGE))
  };
}

module.exports = { RATES, EXTRAS, MIN_CHARGE, priceQuote };
