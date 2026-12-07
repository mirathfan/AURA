import { act, renderHook } from '@testing-library/react-native';
import { useAccountProfileState, useProfilePreferencesState } from './useProfileState';
import { getCachedProfilePreferences } from '../lib/localCache';
import { loadUserAccountProfile, loadUserProfilePreferences } from '../lib/userProfile';

let mockFocusVersion = 0;
let mockUser: {uid: string} | null = {uid: 'owner'};
jest.mock('expo-router', () => ({useFocusEffect: (fn: () => void) => require('react').useEffect(fn, [fn, mockFocusVersion])}));
jest.mock('../hooks/useAuth', () => ({useAuth: () => ({user: mockUser})}));
jest.mock('../lib/localCache', () => ({getCachedProfilePreferences: jest.fn(), setCachedProfilePreferences: jest.fn()}));
jest.mock('../lib/userProfile', () => ({
  EMPTY_USER_PROFILE_PREFERENCES: {body: {}}, EMPTY_USER_ACCOUNT_PROFILE: {name: null},
  loadUserProfilePreferences: jest.fn(), loadUserAccountProfile: jest.fn(),
  saveUserProfilePreferences: jest.fn(), saveUserAccountProfile: jest.fn(),
}));
const profile = (height: number) => ({body: {height}} as Awaited<ReturnType<typeof loadUserProfilePreferences>>);
const flush = async () => { await act(async () => { await Promise.resolve(); }); };
beforeEach(() => {
  jest.resetAllMocks(); mockFocusVersion = 0; mockUser = {uid: 'owner'};
  jest.mocked(getCachedProfilePreferences).mockResolvedValue(null);
  jest.mocked(loadUserProfilePreferences).mockResolvedValue(profile(170));
  jest.mocked(loadUserAccountProfile).mockResolvedValue({name: 'Robin'});
});

it('refreshes the persisted summary when returning from an edit screen', async () => {
  const {result, rerender} = renderHook(useProfilePreferencesState);
  await flush(); expect(result.current.profile.body.height).toBe(170);
  jest.mocked(loadUserProfilePreferences).mockResolvedValue(profile(172));
  mockFocusVersion++; rerender({}); await flush();
  expect(result.current.profile.body.height).toBe(172);
});

it('never lets a late disk cache overwrite a fresh profile response', async () => {
  let finishCache!: (value: any) => void;
  jest.mocked(getCachedProfilePreferences).mockImplementation(() => new Promise(resolve => {finishCache=resolve;}));
  const {result} = renderHook(useProfilePreferencesState);
  await flush(); expect(result.current.profile.body.height).toBe(170);
  await act(async () => {finishCache({data: profile(150)});});
  expect(result.current.profile.body.height).toBe(170);
});

it('refreshes account names on focus and clears the previous account while loading another', async () => {
  const {result, rerender} = renderHook(useAccountProfileState);
  await flush(); expect(result.current.accountProfile.name).toBe('Robin');
  jest.mocked(loadUserAccountProfile).mockResolvedValue({name: 'Updated'});
  mockFocusVersion++; rerender({}); await flush();
  expect(result.current.accountProfile.name).toBe('Updated');
  jest.mocked(loadUserAccountProfile).mockImplementation(() => new Promise(() => {}));
  mockUser={uid:'other'}; rerender({});
  expect(result.current.accountProfile.name).toBeNull();
});
