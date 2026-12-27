import countryToCurrency from "country-to-currency";

const REGION_NAMES = new Intl.DisplayNames(["en"], { type: "region" });
const COUNTRY_TO_CURRENCY = new Map(
  Object.entries(countryToCurrency)
    .map(([code, currency]) => [REGION_NAMES.of(code)?.toLowerCase(), currency])
    .filter(([name, currency]) => name && currency),
);

const COUNTRY_ALIASES = {
  uk: "united kingdom",
  "u.k.": "united kingdom",
  usa: "united states",
  "u.s.": "united states",
  "united states of america": "united states",
  uae: "united arab emirates",
};

// Approximate localized starting tiers anchored to the NGN pricing sheet.
// NGN is the primary base; other currencies are rounded for clean display.
const RATE_FROM_NGN = {
  NGN: { rate: 1, roundTo: 500, label: "NGN (₦)" },
  USD: { rate: 1 / 1000, roundTo: 1, label: "USD ($)" },
  GBP: { rate: 1 / 1250, roundTo: 1, label: "GBP (£)" },
  EUR: { rate: 1 / 1100, roundTo: 1, label: "EUR (€)" },
  GHS: { rate: 1 / 85, roundTo: 5, label: "GHS (₵)" },
  KES: { rate: 1 / 8, roundTo: 50, label: "KES (KSh)" },
  ZAR: { rate: 1 / 55, roundTo: 10, label: "ZAR (R)" },
  CAD: { rate: 1 / 750, roundTo: 1, label: "CAD ($)" },
};

export const SUPPORTED_CURRENCIES = Object.entries(RATE_FROM_NGN).map(([code, meta]) => ({
  code,
  label: meta.label,
}));

export function currencyForEmployerCountry(country) {
  const raw = String(country || "").trim().toLowerCase();
  if (!raw || raw === "remote" || raw === "remote-global") return "USD";
  const canonical = COUNTRY_ALIASES[raw] || raw;
  const detected = COUNTRY_TO_CURRENCY.get(canonical) || "USD";
  return RATE_FROM_NGN[detected] ? detected : "USD";
}

export function convertFromNgn(amountNgn, currency = "NGN") {
  if (!amountNgn) return 0;
  const cfg = RATE_FROM_NGN[currency] || RATE_FROM_NGN.USD;
  const raw = amountNgn * cfg.rate;
  return Math.max(cfg.roundTo, Math.round(raw / cfg.roundTo) * cfg.roundTo);
}

export function formatPlanPrice(amountNgn, currency = "NGN") {
  const converted = convertFromNgn(amountNgn, currency);
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: 0,
  }).format(converted);
}

export const EMPLOYER_PLANS = [
  {
    id: "free",
    name: "Free",
    priceNgn: 0,
    unit: "",
    description: "3 listings in your first 30 days. Verified company badge. Applicants in your dashboard.",
    cta: "Start free",
    featured: false,
  },
  {
    id: "standard",
    name: "Standard",
    priceNgn: 5000,
    unit: "per listing",
    description: "Live for 30 days. Shown in search and job alerts.",
    cta: "Post a job",
    featured: false,
  },
  {
    id: "featured",
    name: "Featured",
    priceNgn: 15000,
    unit: "per listing",
    description: "Top of its category for 7 days. Shared in our WhatsApp channel and social pages.",
    cta: "Feature a job",
    featured: true,
  },
  {
    id: "recruiter",
    name: "Recruiter",
    priceNgn: 50000,
    unit: "per month",
    description: "Up to 10 active listings, 2 featured listings, company profile page, CV downloads and applicant analytics.",
    cta: "Get Recruiter",
    featured: false,
  },
];

export const EMPLOYER_BUNDLES = [
  {
    id: "bundle-5",
    name: "Bundle of 5",
    priceNgn: 20000,
    perListingNgn: 4000,
    validity: "Valid for 90 days",
    bestFor: "Small businesses hiring through the year",
  },
  {
    id: "bundle-10",
    name: "Bundle of 10",
    priceNgn: 35000,
    perListingNgn: 3500,
    validity: "Valid for 90 days",
    bestFor: "Schools, shops, NGOs",
  },
  {
    id: "shortlist",
    name: "Shortlist service",
    priceNgn: 30000,
    perListingNgn: null,
    validity: "From / per role",
    bestFor: "Dubem screens applicants and sends you a shortlist",
  },
];

export const FREE_STARTER_LIMIT = 3;
