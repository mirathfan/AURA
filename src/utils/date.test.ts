import { formatDayKeyShort, formatPlannedToastMessage, parseDayKeyLocal } from "./date";

// Node re-reads TZ on change, so Dates created in these tests use Chicago local time.
process.env.TZ = "America/Chicago";

describe("parseDayKeyLocal", () => {
  it("parses a day key as a local calendar date in Chicago", () => {
    const date = parseDayKeyLocal("2026-12-02");
    expect(date).not.toBeNull();
    expect(date!.getFullYear()).toBe(2026);
    expect(date!.getMonth()).toBe(11);
    expect(date!.getDate()).toBe(2);
    expect(date!.getDay()).toBe(3); // Wednesday
  });

  it("differs from UTC parsing, which shifts to the previous day in Chicago", () => {
    expect(new Date("2026-12-02").getDate()).toBe(1);
    expect(parseDayKeyLocal("2026-12-02")!.getDate()).toBe(2);
  });

  it("rejects malformed or impossible day keys", () => {
    expect(parseDayKeyLocal("2026-12-2")).toBeNull();
    expect(parseDayKeyLocal("2026-02-30")).toBeNull();
    expect(parseDayKeyLocal("not-a-date")).toBeNull();
  });
});

describe("formatDayKeyShort / formatPlannedToastMessage", () => {
  it("formats a Chicago day key without shifting the day", () => {
    expect(formatDayKeyShort("2026-12-02", "en-US")).toBe("Wed, Dec 2");
    expect(formatDayKeyShort("2026-12-03", "en-US")).toBe("Thu, Dec 3");
  });

  it("builds the planned toast text from the dateKey field", () => {
    expect(formatPlannedToastMessage({ dateKey: "2026-12-03", alreadyPlanned: false }, "en-US")).toBe(
      "Planned for Thu, Dec 3.",
    );
    expect(formatPlannedToastMessage({ dateKey: "2026-12-03", alreadyPlanned: true }, "en-US")).toBe(
      "Already planned for Thu, Dec 3.",
    );
  });
});
