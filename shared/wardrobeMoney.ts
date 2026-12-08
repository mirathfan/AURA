/** Exact purchase arithmetic. No conversion, network, or model dependency. */
import { currencyDigits } from "./stylistShopping";

// Common and ISO/CLDR currencies accepted consistently on mobile and backend.
// Explicit list avoids Intl.NumberFormat accepting arbitrary three-letter codes.
const CURRENCIES = new Set(
  "AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP CNY COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SLL SOS SRD SSP STN SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX USD UYU UZS VES VND VUV WST XAF XCD XOF XPF YER ZAR ZMW ZWL".split(
    " ",
  ),
);
export const MAX_PURCHASE_MINOR = 1_000_000_000_000;
export function purchaseCurrency(value: unknown): string {
  const code = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (!CURRENCIES.has(code) || currencyDigits(code) === undefined)
    throw new Error("Choose a supported purchase currency.");
  return code;
}
export function validPurchaseMinor(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= MAX_PURCHASE_MINOR
  );
}
/** User entry uses an ungrouped decimal point. Excess precision is rejected, never rounded on input. */
export function purchaseMinor(value: unknown, currency: string): number | null {
  const code = purchaseCurrency(currency);
  if (value === null || value === undefined || value === "") return null;
  const text =
    typeof value === "number" || typeof value === "string"
      ? String(value).trim()
      : "";
  if (!text) return null;
  if (text.length > 32) throw new Error("Purchase amount is too large.");
  if (!/^\d+(?:\.\d+)?$/.test(text))
    throw new Error("Enter a non-negative amount using a decimal point.");
  const digits = currencyDigits(code) ?? 2;
  const [major, fraction = ""] = text.split(".");
  if (fraction.length > digits && /[1-9]/.test(fraction.slice(digits)))
    throw new Error(`Use at most ${digits} decimal places for ${code}.`);
  const amount =
    BigInt(major) * BigInt(10) ** BigInt(digits) +
    BigInt(fraction.slice(0, digits).padEnd(digits, "0") || "0");
  if (amount > BigInt(MAX_PURCHASE_MINOR))
    throw new Error("Purchase amount is too large.");
  return Number(amount);
}
export function sumPurchaseMinor(values: number[]): number {
  if (values.some((v) => !Number.isSafeInteger(v) || v < 0))
    throw new Error("Invalid monetary amount.");
  const total = values.reduce((sum, value) => sum + BigInt(value), BigInt(0));
  if (total > BigInt(Number.MAX_SAFE_INTEGER))
    throw new Error("Monetary total exceeds the supported range.");
  return Number(total);
}
/** Half-up rounding only at display/statistic boundaries; sums remain exact. */
export function divideMinor(amount: number, count: number): number | null {
  if (
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    !Number.isSafeInteger(count) ||
    count <= 0
  )
    return null;
  const n = BigInt(amount),
    d = BigInt(count);
  return Number(n / d + ((n % d) * BigInt(2) >= d ? BigInt(1) : BigInt(0)));
}
export function purchaseMoney(
  minor: number | null,
  currency: string,
  hidden = false,
): string {
  if (hidden) return "Amount hidden";
  if (minor === null || !Number.isSafeInteger(minor) || minor < 0)
    return "Unknown amount";
  const code = purchaseCurrency(currency),
    digits = currencyDigits(code) ?? 2;
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency: code,
    currencyDisplay: "code",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(minor / 10 ** digits);
}
export function purchaseInput(minor: number | null, currency: string): string {
  if (minor === null) return "";
  return (
    minor /
    10 ** (currencyDigits(purchaseCurrency(currency)) ?? 2)
  ).toFixed(currencyDigits(currency) ?? 2);
}
export function wearsToTarget(
  costMinor: number | null,
  targetMinor: number,
  recordedWears: number,
  strict = false,
) {
  if (
    costMinor === null ||
    !validPurchaseMinor(costMinor) ||
    !validPurchaseMinor(targetMinor) ||
    targetMinor <= 0 ||
    !Number.isSafeInteger(recordedWears) ||
    recordedWears < 0
  )
    return null;
  const cost = BigInt(costMinor),
    target = BigInt(targetMinor);
  const required = Math.max(
    1,
    Number(
      strict ? cost / target + BigInt(1) : (cost + target - BigInt(1)) / target,
    ),
  );
  return {
    required,
    additional: Math.max(0, required - recordedWears),
    strict,
  };
}
