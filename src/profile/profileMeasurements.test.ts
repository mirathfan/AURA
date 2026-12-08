import { updateBodyMeasurement, updateMeasurementUnits } from './profileMeasurements';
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

test('changing units preserves physical measurements in every saved representation', () => {
  const original = {...profile, body: {...profile.body, waist: 81.28, inseam: 76.2}, advancedFit: {waistMeasurement: '81.28', inseam: '76.2', braSize: '34B'}, defaultSizes: {bottomWaist: '32'}};
  const updated = updateMeasurementUnits(original, {length: 'in', weight: 'lb'});
  expect(updated.body.height).toBeCloseTo(170 / 2.54, 4);
  expect(updated.height).toEqual({value: updated.body.height, unit: 'ft_in'});
  expect(updated.body.weight).toBeCloseTo(70 / 0.45359237, 4);
  expect(updated.weight).toEqual({value: updated.body.weight, unit: 'lb'});
  expect(updated.body.waist).toBe(32);
  expect(updated.advancedFit).toEqual({waistMeasurement: '32', inseam: '30', braSize: '34B'});
  expect(updated.defaultSizes).toEqual(original.defaultSizes);
  expect(original.body.waist).toBe(81.28);
});

test('body edits also update legacy advanced-fit mirrors used during save', () => {
  const original = {...profile, body: {...profile.body, waist: 80}, advancedFit: {waistMeasurement: '80'}};
  expect(updateBodyMeasurement(original, 'waist', 85).advancedFit.waistMeasurement).toBe('85');
  expect(updateBodyMeasurement(original, 'waist', null).advancedFit.waistMeasurement).toBeNull();
});

test('repeated unit toggles do not accumulate meaningful physical drift', () => {
  let current = {...profile, advancedFit: {inseam: '76.2'}};
  for (let n = 0; n < 100; n++) {
    current = updateMeasurementUnits(current, {length: 'in', weight: 'lb'}) as typeof current;
    current = updateMeasurementUnits(current, {length: 'cm', weight: 'kg'}) as typeof current;
  }
  expect(current.body.height).toBeCloseTo(170, 3);
  expect(current.body.weight).toBeCloseTo(70, 3);
  expect(Number(current.advancedFit.inseam)).toBeCloseTo(76.2, 3);
});

test('preserves nulls, explicit legacy units, free-form ranges and apparel sizes', () => {
  const original = {...profile, height: {value: null, unit: 'cm' as const}, weight: {value: null, unit: 'kg' as const},
    body: {height: null, weight: null, neck: null}, advancedFit: {inseam: '30 in', waistMeasurement: '80–85', braSize: '34B'}};
  const result = updateMeasurementUnits(original, {length: 'in', weight: 'lb'});
  expect(result.body).toEqual({height: null, weight: null, neck: null});
  expect(result.advancedFit).toEqual({inseam: '30', waistMeasurement: '80–85 cm', braSize: '34B'});
  expect(updateMeasurementUnits(result, {length: 'cm'}).advancedFit.waistMeasurement).toBe('80–85 cm');
});

test('a tagged canonical measurement is not reinterpreted using conflicting legacy labels', () => {
  const original = {...profile, height: {value: 170, unit: 'cm' as const},
    units: {...profile.units, length: 'in' as const}, body: {height: 170}};
  expect(updateMeasurementUnits(original, {length: 'cm'}).body.height).toBe(170);
});
