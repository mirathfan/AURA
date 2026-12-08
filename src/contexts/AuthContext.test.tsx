import { act, render, waitFor } from "@testing-library/react-native";
import { onAuthStateChanged } from "firebase/auth";
import React from "react";

import { AuthProvider, useAuth } from "./AuthContext";
import { withProfileSetup } from "../auth/profileSetup";

jest.mock("../lib/storage", () => ({ Storage: { clearUserScopedData: jest.fn(async () => undefined) } }));
jest.mock("expo-apple-authentication", () => ({ addRevokeListener: jest.fn(() => ({ remove: jest.fn() })) }));

jest.mock("firebase/auth", () => ({
  onAuthStateChanged: jest.fn(),
  beforeAuthStateChanged: jest.fn(() => jest.fn()),
}));

jest.mock("../lib/firebase", () => ({
  auth: {},
  hasFirebaseServices: jest.fn(() => true),
}));

const mockOnAuthStateChanged = onAuthStateChanged as jest.Mock;

describe("AuthProvider profile refresh", () => {
  beforeEach(() => {
    mockOnAuthStateChanged.mockReset();
    mockOnAuthStateChanged.mockImplementation((_auth, onNext) => {
      onNext(null);
      return jest.fn();
    });
  });

  it("publishes a new profile revision when the shared profile is invalidated", async () => {
    const authState = { current: null as ReturnType<typeof useAuth> | null };

    function Consumer() {
      authState.current = useAuth();
      return null;
    }

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    );

    await waitFor(() => expect(authState.current?.loading).toBe(false));
    expect(authState.current?.profileRevision).toBe(0);

    act(() => {
      authState.current?.refreshProfile();
    });

    expect(authState.current?.profileRevision).toBe(1);
  });

  it.each([false, true])("holds routing until profile initialization settles (failure=%s)", async (fail) => {
    let state!: ReturnType<typeof useAuth>;
    let finish!: () => void;
    function Consumer() { state = useAuth(); return null; }
    render(<AuthProvider><Consumer /></AuthProvider>);
    await waitFor(() => expect(state.loading).toBe(false));
    let task!: Promise<unknown>;
    act(() => {
      task = withProfileSetup(async () => {
        await new Promise<void>(resolve => { finish = resolve; });
        if (fail) throw new Error('write failed');
      }).catch(error => error);
      mockOnAuthStateChanged.mock.calls[0][1]({ uid: 'new-owner' });
    });
    expect(state.user?.uid).toBe('new-owner');
    expect(state.loading).toBe(true);
    await act(async () => { finish(); await task; });
    expect(state.loading).toBe(false);
  });
});
