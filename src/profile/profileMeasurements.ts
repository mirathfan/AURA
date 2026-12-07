import type { UserProfilePreferences } from '../types/UserProfilePreferences';

/** Keep the editable body measurements and the onboarding representation aligned. */
export function updateBodyMeasurement(
  profile: UserProfilePreferences,
  field: keyof UserProfilePreferences['body'],
  value: number | null,
): UserProfilePreferences {
  return {
    ...profile,
    body: { ...profile.body, [field]: value },
    ...(field === 'height' ? {height: {value, unit: profile.units.length === 'in' ? 'ft_in' as const : 'cm' as const}} : {}),
    ...(field === 'weight' ? {weight: {value, unit: profile.units.weight}} : {}),
  };
}
