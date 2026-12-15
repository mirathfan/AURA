import { act, renderHook } from "@testing-library/react-native";
import { useAddItemFocus } from "./useAddItemFocus";
let mockFocused = true;
jest.mock("@react-navigation/native", () => ({
  useFocusEffect: (effect: () => (() => void)) => {
    const React = jest.requireActual("react");
    const focused = mockFocused;
    React.useEffect(() => focused ? effect() : undefined, [effect, focused]);
  },
}));

it("keeps extraction alive during edits and saves the latest state only on actual blur", () => {
  const focus = jest.fn(); const blur = jest.fn();
  const { rerender, unmount } = renderHook(({ value }: { value: string }) => useAddItemFocus(() => focus(value), () => blur(value)), { initialProps: { value: "initial" } });
  rerender({ value: "edited" }); rerender({ value: "photo-ready" });
  expect(focus).toHaveBeenCalledTimes(1); expect(blur).not.toHaveBeenCalled();
  act(() => { mockFocused = false; }); rerender({ value: "photo-ready" });
  expect(blur).toHaveBeenCalledTimes(1); expect(blur).toHaveBeenLastCalledWith("photo-ready");
  act(() => { mockFocused = true; }); rerender({ value: "reopened" });
  expect(focus).toHaveBeenCalledTimes(2); expect(focus).toHaveBeenLastCalledWith("reopened");
  unmount(); expect(blur).toHaveBeenCalledTimes(2);
});
