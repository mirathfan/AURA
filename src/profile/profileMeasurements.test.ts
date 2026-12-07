import { updateBodyMeasurement } from './profileMeasurements';
import type { UserProfilePreferences } from '../types/UserProfilePreferences';

const profile = {height: {value: 170, unit: 'cm'}, weight: {value: 70, unit: 'kg'}, body: {height: 170, weight: 70}, units: {length: 'cm', weight: 'kg'}} as UserProfilePreferences;
test.each([['height', 172], ['weight', 75], ['height', null], ['weight', null]] as const)('persists an edited or cleared %s in both representations', (field, value) => {
  const updated = updateBodyMeasurement(profile, field, value);
  expect(updated.body[field]).toBe(value);
  expect(updated[field].value).toBe(value);
  expect(profile.height.value).toBe(170);
});
test('records imperial measurements in the units shown by the editor', () => {
  const imperial = {...profile, units: {...profile.units, length: 'in' as const, weight: 'lb' as const}};
  expect(updateBodyMeasurement(imperial, 'height', 71).height).toEqual({value: 71, unit: 'ft_in'});
  expect(updateBodyMeasurement(imperial, 'weight', 160).weight).toEqual({value: 160, unit: 'lb'});
});
