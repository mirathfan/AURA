import React from "react";
import { render } from "@testing-library/react-native";
import { ClosetHeader } from "./ClosetHeader";

jest.mock("@/src/hooks/useAppTheme", () => ({ useAppTheme: () => ({colors:{}}) }));
jest.mock("@/src/hooks/useResponsiveLayout", () => ({ useResponsiveLayout: () => ({titleScale:1}) }));
jest.mock("@/src/components/ui/auraStylePrimitives", () => ({ auraTypography: {screenTitle:{}} }));
jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));

it("keeps the closet summary in its own native parent when the partial wardrobe count changes", () => {
  const screen = (partial: boolean) => <ClosetHeader totalCount={partial ? 150 : 10} partial={partial} onOpenOrganize={() => {}} />;
  const view = render(screen(true));
  const parent = view.getByTestId("closet-count-summary");
  expect(parent.props.collapsable).toBe(false);
  expect(view.getByText(/Search covers loaded pieces/)).toBeTruthy();
  view.rerender(screen(false));
  expect(view.getByTestId("closet-count-summary")).toBe(parent);
  expect(view.queryByText(/Search covers loaded pieces/)).toBeNull();
  expect(view.getByText("10 pieces")).toBeTruthy();
  view.rerender(screen(true));
  expect(view.getByText(/Search covers loaded pieces/)).toBeTruthy();
});
