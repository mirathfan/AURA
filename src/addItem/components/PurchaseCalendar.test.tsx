import { fireEvent, render } from "@testing-library/react-native";
import React from "react";
import { PurchaseCalendar, purchaseMonth } from "./PurchaseCalendar";

jest.mock("../../hooks/useAppTheme", () => ({ useAppTheme: () => ({ colors: {} }) }));
jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));

it("selects a past day in local calendar time across a year boundary", () => {
  const pick = jest.fn();
  const screen = render(<PurchaseCalendar value="2024-01-02" onChange={pick} />);
  fireEvent.press(screen.getByLabelText("Previous month"));
  fireEvent.press(screen.getByLabelText("2023-12-31"));
  expect(pick).toHaveBeenCalledWith("2023-12-31");
  expect(purchaseMonth(2024, 1).filter(Boolean)).toHaveLength(29);
});
