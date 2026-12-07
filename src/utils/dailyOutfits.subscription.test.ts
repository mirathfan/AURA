import { subscribeOutfitByDate } from './dailyOutfits';

const mockWatch = jest.fn();
const mockStop = jest.fn();
jest.mock('../lib/mediaFirestore', () => ({
  doc: (...path: string[]) => path.slice(1).join('/'),
  onSnapshot: (...args: unknown[]) => mockWatch(...args),
}));
jest.mock('../lib/firebase', () => ({db: {}}));
jest.mock('../lib/auraMemory', () => ({}));
jest.mock("../lib/wardrobeFinancial", () => ({}));


it('shares the same owner and day, including an empty result, and isolates other accounts and dates', () => {
  mockWatch.mockReturnValue(mockStop);
  const first = jest.fn(), second = jest.fn();
  const closeA = subscribeOutfitByDate('a', '2026-12-07', first);
  mockWatch.mock.calls[0][1]({exists: () => false});
  const closeB = subscribeOutfitByDate('a', '2026-12-07', second);
  expect(mockWatch).toHaveBeenCalledTimes(1);
  expect(second).toHaveBeenCalledWith(null);
  const closeC = subscribeOutfitByDate('b', '2026-12-07', jest.fn());
  const closeD = subscribeOutfitByDate('a', '2026-12-08', jest.fn());
  expect(mockWatch).toHaveBeenCalledTimes(3);
  closeA();
  expect(mockStop).not.toHaveBeenCalled();
  closeB(); closeB(); closeC(); closeD();
  expect(mockStop).toHaveBeenCalledTimes(3);
});
