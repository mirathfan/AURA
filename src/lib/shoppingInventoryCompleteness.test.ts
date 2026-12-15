import { detectShoppingWardrobeGaps } from './shoppingWardrobeGaps';

test('a truncated inventory cannot invent a missing footwear purchase gap', () => {
  const wardrobeItems = Array.from({ length: 250 }, (_, n) => ({ id: `item-${n}`, name: n % 2 ? 'Trousers' : 'Shirt', category: n % 2 ? 'bottom' : 'top' }));
  expect(detectShoppingWardrobeGaps({ wardrobeItems }).some(gap => gap.category === 'footwear')).toBe(true);
  expect(detectShoppingWardrobeGaps({ wardrobeItems, inventoryComplete: false } as Parameters<typeof detectShoppingWardrobeGaps>[0])).toEqual([]);
  expect(detectShoppingWardrobeGaps({ wardrobeItems: [...wardrobeItems, { id: 'last-shoe', name: 'Loafers', category: 'footwear' }] })).toEqual([]);
});
