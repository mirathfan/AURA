jest.mock("./wardrobeFinancial", () => ({ financialAction: jest.fn() }));
import { markOutfitWorn, planOutfitForToday } from './wearOutfit';
import { getDoc, writeBatch } from './mediaFirestore';
import type { AuraLook } from '@/src/types/aura';
jest.mock('./mediaFirestore',()=>({getDoc:jest.fn(),writeBatch:jest.fn(),doc:jest.fn(),serverTimestamp:jest.fn()}));
jest.mock('./firebase',()=>({db:{}}));
jest.mock('./auraMemory',()=>({}));
jest.mock('./assistantMemory',()=>({}));
jest.mock('./items',()=>({MAX_WEARS_BEFORE_WASH:3,normalizeLaundryStatus:jest.fn()}));
const look={lookTitle:'Idea',pieces:[{role:'top',source:'closet',itemId:'shirt',itemName:'Owned shirt'},{role:'footwear',source:'suggested',itemId:null,itemName:'Suggested shoes'}]} as AuraLook;
test.each([markOutfitWorn,planOutfitForToday])('mixed ideas cannot enter wear or calendar operations',async action=>{
  await expect(action({uid:'owner',source:'saved_look',look})).rejects.toThrow(/suggested purchases/);
  expect(getDoc).not.toHaveBeenCalled();expect(writeBatch).not.toHaveBeenCalled();
});
