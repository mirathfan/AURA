import * as AppleAuthentication from "expo-apple-authentication";
import { Platform } from "react-native";
import { handleAppleCredentialRevoked } from "../auth/appleRevocation";
import { User, beforeAuthStateChanged, onAuthStateChanged } from "firebase/auth";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { isProfileSetupPending, subscribeProfileSetup } from "../auth/profileSetup";

import { auth, hasFirebaseServices } from "../lib/firebase";

const AUTH_CHECK_TIMEOUT_MS = 10_000;

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  authCheckTimedOut: boolean;
  retryAuthCheck: () => void;
  profileRevision: number;
  refreshProfile: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const profileSetupPending = useSyncExternalStore(subscribeProfileSetup, isProfileSetupPending, isProfileSetupPending);
  const observedUid = useRef<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authCheckTimedOut, setAuthCheckTimedOut] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [profileRevision, setProfileRevision] = useState(0);

  useEffect(() => {
    let settled = false;
    setLoading(true);
    setAuthCheckTimedOut(false);

    if (!hasFirebaseServices()) {
      setUser(null);
      setLoading(false);
      return () => {
        settled = true;
      };
    }

    const timeout = setTimeout(() => {
      if (!settled) {
        setAuthCheckTimedOut(true);
      }
    }, AUTH_CHECK_TIMEOUT_MS);

    const stopBeforeAuth = beforeAuthStateChanged(auth, async nextUser => {
      if (process.env.EXPO_PUBLIC_WISHLIST_PUSH_ENABLED === "true" && auth.currentUser && auth.currentUser.uid !== nextUser?.uid) {
        await (await import("../lib/wishlistPush")).revokeWishlistPush();
      }
    });
    const unsub = onAuthStateChanged(
      auth,
      (nextUser) => {
        settled = true;
        clearTimeout(timeout);
        const previousUid = observedUid.current;
        observedUid.current = nextUser?.uid || null;
        if (previousUid !== observedUid.current) void import("../lib/wishlist").then(m => m.clearWishlistSession(previousUid));
        if (previousUid !== observedUid.current) void import("../lib/wardrobeFinancial").then(m => m.clearFinancialSession(previousUid));
        setUser(nextUser);
        setLoading(false);
        setAuthCheckTimedOut(false);
      },
      () => {
        if (__DEV__) {
          console.warn("[Auth] Session check failed");
        }
        settled = true;
        clearTimeout(timeout);
        setAuthCheckTimedOut(true);
      },
    );

    return () => {
      settled = true;
      clearTimeout(timeout);
      unsub();
      stopBeforeAuth();
    };
  }, [retryKey]);

  useEffect(() => {
    if (Platform.OS !== "ios" || !user?.providerData?.some((provider) => provider.providerId === "apple.com")) return;
    const subscription = AppleAuthentication.addRevokeListener(() => { void handleAppleCredentialRevoked(user); });
    return () => subscription.remove();
  }, [user]);

  const retryAuthCheck = useCallback(() => {
    setRetryKey((value) => value + 1);
  }, []);

  const refreshProfile = useCallback(() => {
    setProfileRevision((value) => value + 1);
  }, []);

  const value = useMemo(
    () => ({ user, loading: loading || profileSetupPending, authCheckTimedOut, retryAuthCheck, profileRevision, refreshProfile }),
    [authCheckTimedOut, loading, profileSetupPending, profileRevision, refreshProfile, retryAuthCheck, user],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
