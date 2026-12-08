import type { UserProfilePreferences } from '../types/UserProfilePreferences';

const advancedBodyFields = {
  chest: 'bust', waist: 'waistMeasurement', hips: 'hips', inseam: 'inseam',
  shoulders: 'shoulderWidth', sleeve: 'sleeveLength',
} as const;
const rounded = (value: number) => Math.round(value * 1e6) / 1e6;
const convert = (value: number | null | undefined, factor: number) =>
  value == null ? value : Number.isFinite(value) ? rounded(value * factor) : null;

/** Numeric body/advanced-fit fields use the saved display units. Explicitly
 * unit-tagged height/weight are authoritative. Preserve ambiguous legacy text
 * with its original unit instead of guessing a different physical measurement.
 */
export function updateMeasurementUnits(
  profile: UserProfilePreferences,
  units: Partial<Pick<UserProfilePreferences['units'], 'length' | 'weight'>>,
): UserProfilePreferences {
  const nextUnits = { ...profile.units, ...units };
  const next = { ...profile, units: nextUnits, body: {...profile.body}, advancedFit: {...profile.advancedFit} };
  if (nextUnits.length !== profile.units.length) {
    const factor = nextUnits.length === 'in' ? 1 / 2.54 : 2.54;
    for (const field of Object.keys(next.body) as (keyof UserProfilePreferences['body'])[]) {
      if (field !== 'weight') next.body[field] = convert(next.body[field], factor);
    }
    const heightUnit = profile.height.unit === 'ft_in' ? 'in' : 'cm';
    const height = profile.height.value == null ? next.body.height :
      convert(profile.height.value, heightUnit === nextUnits.length ? 1 : factor);
    next.height = {value: height ?? null, unit: nextUnits.length === 'in' ? 'ft_in' : 'cm'};
    next.body.height = height;
    next.unitsPreference = nextUnits.length === 'in' ? 'imperial' : 'metric';
    for (const field of Object.values(advancedBodyFields)) {
      const value = next.advancedFit[field];
      if (typeof value !== 'string' || !value.trim()) continue;
      const match = value.trim().match(/^([+-]?\d+(?:\.\d+)?)\s*(cm|in)?$/i);
      if (match) {
        const sourceUnit = match[2]?.toLowerCase() ?? profile.units.length;
        next.advancedFit[field] = String(convert(Number(match[1]), sourceUnit === nextUnits.length ? 1 : factor));
      } else if (!/\b(cm|in|inch|inches)\b|["′″]/i.test(value)) {
        next.advancedFit[field] = `${value} ${profile.units.length}`;
      }
    }
  }
  if (nextUnits.weight !== profile.units.weight) {
    const factor = nextUnits.weight === 'lb' ? 1 / 0.45359237 : 0.45359237;
    const weight = profile.weight.value == null ? convert(profile.body.weight, factor) :
      convert(profile.weight.value, profile.weight.unit === nextUnits.weight ? 1 : factor);
    next.weight = {value: weight ?? null, unit: nextUnits.weight};
    next.body.weight = weight;
  }
  return next;
}

/** Keep the editable body measurements and the onboarding representation aligned. */
export function updateBodyMeasurement(
  profile: UserProfilePreferences,
  field: keyof UserProfilePreferences['body'],
  value: number | null,
): UserProfilePreferences {
  return {
    ...profile,
    body: { ...profile.body, [field]: value },
    ...(field in advancedBodyFields ? {advancedFit: {...profile.advancedFit,
      [advancedBodyFields[field as keyof typeof advancedBodyFields]]: value == null ? null : String(value),
    }} : {}),
    ...(field === 'height' ? {height: {value, unit: profile.units.length === 'in' ? 'ft_in' as const : 'cm' as const}} : {}),
    ...(field === 'weight' ? {weight: {value, unit: profile.units.weight}} : {}),
  };
}
