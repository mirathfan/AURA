import { saveNewUserProfile } from './userProfile';
import { saveUserAccountProfile, saveUserProfilePreferences } from '../lib/userProfile';

jest.mock('../lib/userProfile', () => ({
  EMPTY_USER_PROFILE_PREFERENCES: {},
  saveUserAccountProfile: jest.fn(),
  saveUserProfilePreferences: jest.fn(),
}));

beforeEach(() => jest.resetAllMocks());

it('commits the account permit before requesting the preferences permit for the same document', async () => {
  let commitAccount!: () => void;
  jest.mocked(saveUserAccountProfile).mockImplementation(() => new Promise(resolve => { commitAccount = resolve; }));
  const pending = saveNewUserProfile('owner', 'Robin Audit', 'fixture@example.invalid');
  expect(saveUserAccountProfile).toHaveBeenCalledWith('owner', { name: 'Robin Audit', displayName: 'Robin Audit' });
  expect(saveUserProfilePreferences).not.toHaveBeenCalled();
  commitAccount();
  await pending;
  expect(saveUserProfilePreferences).toHaveBeenCalledWith('owner', expect.objectContaining({ firstName: 'Robin', onboardingCompleted: false }));
});

it('does not start a second write after the account commit fails', async () => {
  jest.mocked(saveUserAccountProfile).mockRejectedValue(new Error('permission-denied'));
  await expect(saveNewUserProfile('owner', 'Robin', null)).rejects.toThrow('permission-denied');
  expect(saveUserProfilePreferences).not.toHaveBeenCalled();
});
