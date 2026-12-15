import { additionalOutfitCost, validProductReference, moneyToMinor, ownedOutfitItemIds, parseStylistShoppingIntent, productReference, stripShoppingSnapshots } from '../../shared/stylistShopping';
import type { ProductOption } from '../../shared/shoppingProducts';
const now=Date.parse('2026-12-04T18:00:00Z');
const product:ProductOption={id:'channel3-fixture',providerProductId:'fixture',sourceProvider:'channel3',title:'Fixture shoe',brand:'Fixture',merchant:'shop.example',productUrl:'https://shop.example/shoe',price:49.99,currency:'USD',source:'live',tier:'budget',affiliateEligible:false,lastUpdatedAt:new Date(now).toISOString()};
const item={sourceType:'shopping' as const,role:'footwear',itemId:'',product,productRef:{provider:'channel3' as const,productId:'fixture',merchant:'shop.example',currency:'USD',country:'US'}};
test.each(['Give me three outfits for a date.','Use only clothes I own.','I do not want to buy anything.','Make this outfit more formal.'])('wardrobe-first default: %s',query=>{expect(parseStylistShoppingIntent(query).permitted).toBe(false);});
test('shopping follow-ups preserve category, budget and occasion; owned-only stops shopping',()=>{
  const start=parseStylistShoppingIntent('Find better shoes for a date outfit under $80');
  expect(start).toMatchObject({permitted:true,targetRole:'footwear',occasion:'date',budget:{categoryMinor:{footwear:7999}}});
  const next=parseStylistShoppingIntent('Show me something brown instead',start);
  expect(next).toMatchObject({permitted:true,targetRole:'footwear',color:'brown',occasion:'date',budget:start.budget});
  expect(parseStylistShoppingIntent('Actually, use my own shoes',next).permitted).toBe(false);
  expect(parseStylistShoppingIntent('Give me a new outfit for work',next).permitted).toBe(false);
});
test('total, per-item and category ceilings are distinct, and explicit new budgets replace only their scope',()=>{
  const total=parseStylistShoppingIntent('An outfit under $100 total');
  const each=parseStylistShoppingIntent('Under $50 per item',total);
  const shoes=parseStylistShoppingIntent('Spend no more than $80 on shoes',each);
  expect(shoes.budget).toEqual({currency:'USD',totalMinor:9999,perItemMinor:4999,categoryMinor:{footwear:8000}});
  expect(parseStylistShoppingIntent('Change budget to $120 total',shoes).budget.totalMinor).toBe(12000);
});
test('integer arithmetic enforces price boundaries and owned items cost zero',()=>{
  const budget={currency:'USD',totalMinor:4999,categoryMinor:{}};
  expect(additionalOutfitCost([{itemId:'owned',role:'top'},item],budget,now)).toMatchObject({additionalMinor:4999,eligible:true,estimated:true});
  expect(additionalOutfitCost([item],{...budget,totalMinor:4998},now).eligible).toBe(false);
  expect(moneyToMinor(0.1+0.2,'USD')).toBe(30);
  expect(moneyToMinor(49.999,'USD')).toBeUndefined();
  expect(moneyToMinor(100,'JPY')).toBe(100);
});
test('unknown, stale, unavailable and mixed-currency offers cannot pass budget validation',()=>{
  const budget={currency:'USD',totalMinor:10000,categoryMinor:{}};
  for(const patch of [{price:undefined},{currency:'EUR'},{lastUpdatedAt:'2020-01-01T00:00:00Z'},{inStock:false}]) expect(additionalOutfitCost([{...item,product:{...product,...patch}}],budget,now).eligible).toBe(false);
  expect(additionalOutfitCost([{...item,product:undefined}],budget,now).additionalMinor).toBeNull();
});
test('the same purchase reused across looks is counted once; category sums cannot exceed caps',()=>{
  const budget={currency:'USD',totalMinor:5000,categoryMinor:{footwear:5000}};
  expect(additionalOutfitCost([item,item],budget,now).additionalMinor).toBe(4999);
  const second={...item,productRef:{...item.productRef,productId:'second'},product:{...product,id:'second'}};
  expect(additionalOutfitCost([item,second],budget,now).issues).toContain('category_budget');
});
test('saved purchases retain references only and never masquerade as closet items',()=>{
  const saved=stripShoppingSnapshots({items:[{itemId:'owned',sourceType:'owned' as const}, {...item,itemId:'fake-owned',imageUrl:'https://cdn.example/photo',productRef:{...item.productRef,imageUrl:'secret'}}]});
  expect(ownedOutfitItemIds(saved.items)).toEqual(['owned']);
  expect(saved.items[1]).toMatchObject({sourceType:'shopping',itemId:'',imageUrl:null,name:'Suggested shoes'});
  expect(JSON.stringify(saved)).not.toContain('49.99');
  expect(JSON.stringify(saved)).not.toContain('secret');
  expect(JSON.stringify(saved)).not.toContain('https://');
});

test('callable null optional caps do not turn an absent per-item limit into zero',()=>{
  const item={role:'footwear',sourceType:'shopping' as const,product:{price:25,currency:'USD',lastUpdatedAt:new Date().toISOString()} as import('../../shared/shoppingProducts').ProductOption};
  expect(additionalOutfitCost([item],{currency:'USD',categoryMinor:{},totalMinor:10000,perItemMinor:null as unknown as number}).eligible).toBe(true);
});


test('validated Channel3 attributed offers keep their merchant identity without accepting spoofed hosts',()=>{
  const attributed={...product,affiliateEligible:true,productUrl:'https://buy.trychannel3.com/fixture'};
  expect(productReference(attributed)).toMatchObject({provider:'channel3',merchant:'shop.example',productId:'fixture'});
  expect(productReference({...attributed,productUrl:'https://buy.trychannel3.com.evil.example/fixture'})).toBeUndefined();
  expect(productReference({...attributed,productUrl:'https://evil.buy.trychannel3.com/fixture'})).toBeUndefined();
});

test('malformed reference options fail safely before normalization',()=>{
 expect(validProductReference({...item.productRef,selectedOptions:[{name:123,label:'L'}]})).toBe(false);
 expect(validProductReference({...item.productRef,selectedOptions:[{name:'Size',label:'L'},{name:' size ',label:'M'}]})).toBe(false);
});
