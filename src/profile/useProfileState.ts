import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert } from 'react-native';
import { useAuth } from '@/src/hooks/useAuth';
import { getCachedProfilePreferences, setCachedProfilePreferences } from '@/src/lib/localCache';
import { EMPTY_USER_PROFILE_PREFERENCES, EMPTY_USER_ACCOUNT_PROFILE, loadUserAccountProfile, loadUserProfilePreferences, saveUserAccountProfile, saveUserProfilePreferences, type UserAccountProfile } from '@/src/lib/userProfile';
import type { UserProfilePreferences } from '@/src/types/UserProfilePreferences';

export function useProfilePreferencesState() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<UserProfilePreferences>(EMPTY_USER_PROFILE_PREFERENCES);

  useFocusEffect(useCallback(() => {
    let cancelled = false;
    if (!user?.uid) {
      setProfile(EMPTY_USER_PROFILE_PREFERENCES);
      setLoading(false);
      return;
    }
    setProfile(EMPTY_USER_PROFILE_PREFERENCES);
    setLoading(true);
    let receivedProfile = false;
    void getCachedProfilePreferences(user.uid).then((cached) => {
      if (!cancelled && !receivedProfile && cached?.data) {
        setProfile(cached.data);
        setLoading(false);
      }
    });
    void loadUserProfilePreferences(user.uid)
      .then((nextProfile) => {
        receivedProfile = true;
        if (!cancelled) setProfile(nextProfile);
      })
      .catch(() => {
        if (!cancelled) {
          Alert.alert("Profile", "Unable to load profile.");
          setProfile(EMPTY_USER_PROFILE_PREFERENCES);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.uid]));

  const save = useCallback(async () => {
    if (!user?.uid) {
      Alert.alert("Profile", "Please sign in first.");
      return;
    }
    try {
      setSaving(true);
      await saveUserProfilePreferences(user.uid, profile);
      void setCachedProfilePreferences(user.uid, profile);
      Alert.alert("Saved", "Profile updated.");
    } catch {
      Alert.alert("Save failed", "Unable to save profile.");
    } finally {
      setSaving(false);
    }
  }, [profile, user?.uid]);

  return { user, loading, saving, profile, setProfile, save };
}

export function useAccountProfileState() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [accountProfile, setAccountProfile] = useState<UserAccountProfile>(EMPTY_USER_ACCOUNT_PROFILE);

  useFocusEffect(useCallback(() => {
    let cancelled = false;
    if (!user?.uid) {
      setAccountProfile(EMPTY_USER_ACCOUNT_PROFILE);
      setLoading(false);
      return;
    }
    setAccountProfile(EMPTY_USER_ACCOUNT_PROFILE);
    setLoading(true);
    void loadUserAccountProfile(user.uid)
      .then((nextProfile) => {
        if (!cancelled) setAccountProfile(nextProfile);
      })
      .catch(() => {
        if (!cancelled) {
          Alert.alert("Account", "Unable to load account.");
          setAccountProfile(EMPTY_USER_ACCOUNT_PROFILE);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.uid]));

  const save = useCallback(async () => {
    if (!user?.uid) {
      Alert.alert("Account", "Please sign in first.");
      return;
    }
    try {
      setSaving(true);
      await saveUserAccountProfile(user.uid, accountProfile);
      Alert.alert("Saved", "Account updated.");
    } catch {
      Alert.alert("Save failed", "Unable to save account.");
    } finally {
      setSaving(false);
    }
  }, [accountProfile, user?.uid]);

  return { user, loading, saving, accountProfile, setAccountProfile, save };
}

