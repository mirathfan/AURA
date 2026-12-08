import OutfitPurchaseValue from "../financial/OutfitPurchaseValue";
import HypotheticalWearCost from "../financial/HypotheticalWearCost";
import { wishlistMinor } from "@/shared/wishlist";
import { useWishlist, savedWishlistProduct, savedWishlistReference, toggleWishlistReference, toggleWishlistProduct } from "@/src/lib/wishlist";
import React from 'react';
import { Alert, Linking, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { AppColors } from '@/constants/theme';
import { additionalOutfitCost, isShoppingItem, minorToMoney, SHOPPING_ROLE_NOUN, type ShoppingRole } from '@/shared/stylistShopping';
import { productAvailabilityLabel, productPriceLabel } from '@/shared/productOffer';
import type { ProductOption } from '@/shared/shoppingProducts';
import type { AuraAgentOutfit, AuraAgentResponse, AuraAgentSuggestedAction } from '@/src/types/auraAgent';
import { auth } from '@/src/lib/firebase';
import { formatMoney } from '@/src/lib/currency';
import { productOptionToShoppingProduct } from '@/src/lib/productRecommendations';
import { refreshStylistProduct } from '@/src/lib/shoppingDiscovery';
import { setVisualSource, visualSourceForProduct, visualSearchEnabled } from '@/src/lib/visualSearch';
import type { ShoppingRecommendationCandidate } from '@/src/types/shoppingRecommendations';
import type { WardrobeSuggestion } from '@/src/lib/wardrobeSuggestions';
import AuraPressable from './AuraPressable';
import ShopOptionsSheet from '../shop/ShopOptionsSheet';

export default function AuraStylistShopping({colors, outfit, response, disabled, onAction}: {
  colors:AppColors; outfit?:AuraAgentOutfit|null; response?:AuraAgentResponse; disabled?:boolean;
  onAction?:(action:AuraAgentSuggestedAction,outfit?:AuraAgentOutfit|null)=>void;
}) {
  const wishlist=useWishlist();
  const [expanded,setExpanded]=React.useState(false);
  const [busy,setBusy]=React.useState<string>();
  const [offers,setOffers]=React.useState<Record<string,ProductOption|null>>({});
  const [sheet,setSheet]=React.useState<ProductOption[]|null>(null);
  React.useEffect(()=>{setExpanded(false);setOffers({});setSheet(null);},[outfit?.outfitId]);
  const shopping=outfit?.items.filter(isShoppingItem)??[];
  const context=outfit?.shoppingContext??response?.shoppingContext;
  const currentItems=(outfit?.items??[]).map(i=>i.productRef && i.productRef.productId in offers ? {...i,product:offers[i.productRef.productId]??undefined} : i);
  const financialOutfit=React.useMemo(()=>outfit?{...outfit,items:(outfit.items??[]).map(i=>i.productRef && i.productRef.productId in offers?{...i,product:offers[i.productRef.productId]??undefined}:i)}:null,[outfit,offers]);
  const cost=context?additionalOutfitCost(currentItems,context.budget):undefined;
  const suggestion=React.useMemo<WardrobeSuggestion>(()=>({id:`stylist-${outfit?.outfitId??'discovery'}`,itemType:'Outfit products',category:'footwear',reason:'Options selected for your request',priority:'medium',impactScore:0,outfitsUnlockedEstimate:0,styleTags:[],preferredColors:[],priceTiers:['budget','mid','premium']}),[outfit?.outfitId]);
  const recommendations=React.useMemo<ShoppingRecommendationCandidate[]>(()=> (sheet??[]).map(p=>({product:productOptionToShoppingProduct(p),score:0,purpose:'completes_existing_outfit',reasons:['completes_outfit'],explanation:'Selected for this outfit. Confirm the current price and availability.'})),[sheet]);
  const button=(label:string,action:()=>void,key=label)=><AuraPressable key={key} accessibilityRole="button" accessibilityLabel={label} disabled={!!disabled||!!busy} onPress={action} style={{minHeight:36,justifyContent:'center',paddingHorizontal:9,borderWidth:1,borderColor:colors.borderSoft,borderRadius:14}}><Text style={{color:colors.textSecondary,fontSize:12,fontWeight:'600'}}>{label}</Text></AuraPressable>;
  const refine=(query:string)=>onAction?.({id:'stylist-'+query,type:'refine',label:query,payload:{mode:'refine_outfit',query}},outfit);
  async function view(item:NonNullable<AuraAgentOutfit['items']>[number]) {
    const ref=item.productRef;if(!ref)return;
    if (ref.provider === "serpapi" && ref.productUrl) { await Linking.openURL(ref.productUrl).catch(()=>Alert.alert("Could not open product", "Try again later.")); return; }
    setBusy(ref.productId);
    try {
      const fresh=await refreshStylistProduct(ref);setOffers(current=>({...current,[ref.productId]:fresh}));
      if(!fresh) {Alert.alert('Offer unavailable','This saved product is no longer available. Choose another product or use an item from your closet.');return;}
      setSheet([fresh]);
    } catch {Alert.alert('Could not refresh','The saved idea is still here. Try again later or use a closet item.');}
    finally {setBusy(undefined);}
  }
  function similar() {
    const role=response?.visualSearchRole;
    const item=outfit?.items.find(i=>i.role===role);
    const source=item?.product?visualSourceForProduct(item.product):item?.imageUrl?{uri:item.imageUrl,label:item.name,category:item.category}:undefined;
    if(!source){Alert.alert('Choose an image','Select a closet photo or product image in Find Similar.');}
    setVisualSource(source);router.push('/visual-search');
  }
  const shown=!!outfit||!!response?.shoppingProducts?.length||!!response?.shoppingRefs?.length;
  if(!shown)return null;
  return <View testID="stylist-shopping-details" style={{gap:8}}>
    <OutfitPurchaseValue outfit={financialOutfit} />
    {outfit?<Text style={{color:colors.textSecondary,fontSize:13}}>{shopping.length?`${outfit.items.length-shopping.length} owned · ${shopping.length} suggested purchase${shopping.length>1?'s':''}`:'From your closet'}{shopping.length?`\n${cost?.additionalMinor!=null?`Estimated additional cost ${formatMoney(minorToMoney(cost.additionalMinor,cost.currency),cost.currency)}`:'Check current price'} · excludes tax and shipping`:' · Additional cost $0'}</Text>:null}
    {cost && !cost.eligible && shopping.length?<Text style={{color:colors.textMuted,fontSize:12}}>Refresh offers before choosing. Current price or availability needs checking.</Text>:null}
    {shopping.length?button(expanded?'Hide purchase options':'Purchase options',()=>setExpanded(!expanded)):null}
    {expanded?shopping.map(item=>{
      const product=item.productRef && item.productRef.productId in offers?offers[item.productRef.productId]:item.product;
      const role=SHOPPING_ROLE_NOUN[item.role as ShoppingRole]??item.role;
      return <View key={`${item.role}-${item.productRef?.productId}`} style={{gap:6,paddingVertical:6}}>
        <Text style={{color:colors.text,fontSize:13,fontWeight:'600'}}>Suggested purchase · {product?.title??item.name}</Text>
        <Text style={{color:colors.textMuted,fontSize:12}}>{product?`${productPriceLabel(product,formatMoney(product.price??0,product.currency))} · ${productAvailabilityLabel(product)}`:'Saved product reference · refresh for price and photo'}</Text>
        {product && <HypotheticalWearCost amountMinor={product.price == null ? null : wishlistMinor(product.price,product.currency || 'USD')} currency={product.currency || 'USD'} />}
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>
          {button(busy===item.productRef?.productId?'Refreshing…':'View product',()=>void view(item))}
          {product ? button(savedWishlistProduct(wishlist.items,product)?'Remove from wishlist':'Save product',()=>{setBusy(product.id);void toggleWishlistProduct(wishlist.items,product).catch(()=>Alert.alert('Wishlist unavailable','Please try again.')).finally(()=>setBusy(undefined));}) : item.productRef ? button(savedWishlistReference(wishlist.items,item.productRef)?'Remove from wishlist':'Save product',()=>{setBusy(item.productRef!.productId);void toggleWishlistReference(wishlist.items,item.productRef!).catch(()=>Alert.alert('Wishlist unavailable','Please try again.')).finally(()=>setBusy(undefined));}) : null}
          {onAction?button('Find cheaper',()=>refine(`Find cheaper ${role}`)):null}
          {onAction?button('Use my own',()=>refine(`Use my own ${role}`)):null}
          {onAction?button('Remove purchase',()=>refine(`Remove suggested ${role}`)):null}
        </View>
      </View>;
    }):null}
    {response?.visualSearchRole && visualSearchEnabled()?button('Review image in Find Similar',similar):null}
    {button('Wishlist',()=>router.push('/wishlist'))}
    {response?.shoppingProducts?.length?button(`View ${response.shoppingProducts.length} product options`,()=>setSheet(response.shoppingProducts!)):null}
    {!response?.shoppingProducts?.length && response?.shoppingRefs?.length?button('Refresh saved product options',()=>{
      setBusy('discovery');void Promise.all(response.shoppingRefs!.slice(0,6).map(refreshStylistProduct)).then(p=>{const found=p.filter((v):v is ProductOption=>!!v);if(found.length)setSheet(found);else Alert.alert('Offers unavailable','Try a new search or use your closet.');}).catch(()=>Alert.alert('Could not refresh','Try again later.')).finally(()=>setBusy(undefined));
    }):null}
    <ShopOptionsSheet visible={sheet!==null} suggestion={suggestion} userId={auth.currentUser?.uid} sourceScreen="aura_chat" shoppingRecommendations={recommendations} allowSearchRetry={false} onDismiss={()=>setSheet(null)} />
  </View>;
}
