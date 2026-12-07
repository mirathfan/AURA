import {outfitEvidenceLimit, groundOutfitText, unsupportedOutfitClaim} from "../../../../../shared/auraGrounding";
const pieces = [{name:"White Oxford Shirt",role:"top",colors:["white"]},{name:"Dark Indigo Jeans",role:"bottom",aiMetadata:{material:"denim"}},{name:"Black Chelsea Boots",role:"footwear",colors:["black"]}];
test("Oxford shirts and linked clauses survive without confusing shoe categories",()=>{
  const message="Try the white Oxford with dark indigo jeans; the black Chelsea boots sharpen the hem.";
  expect(groundOutfitText(message,pieces)).toBe(message);
});
test("discard a dependent observation after its unsupported antecedent",()=>{
  expect(groundOutfitText("The sandals are waterproof. They work beautifully.",pieces)).toBe("");
});
test("keep a supported independent reason when the next clause overclaims",()=>{
  expect(groundOutfitText("The black boots echo the denim, but they are slip-proof.",pieces)).toBe("The black boots echo the denim.");
});
test("comfort during long standing is not established by a shoe category",()=>{
  expect(unsupportedOutfitClaim("The boots work well for standing for hours.",pieces)).toBe(true);
  expect(unsupportedOutfitClaim("Use these boots only if they have felt comfortable on a similar outing.",pieces)).toBe(false);
});

it("separates ice from office and describes only missing footwear evidence",()=>{
  const shoes = {name:"Field boots",role:"footwear",aiMetadata:{verifiedPerformance:{waterproof:true}}};
  expect(outfitEvidenceLimit([shoes],"rain at the office")).toBe("");
  expect(outfitEvidenceLimit([shoes],"ice on the path")).not.toMatch(/waterproofing/i);
  expect(outfitEvidenceLimit([shoes],"ice on the path")).toMatch(/traction/i);
  expect(outfitEvidenceLimit([{...shoes,aiMetadata:{verifiedPerformance:{traction:true}}}],"snow")).not.toMatch(/traction/i);
});

it("keeps explicit optional-item language without permitting an unrelated garment",()=>{
  expect(groundOutfitText("These boots finish the look, no sandals needed.", pieces)).toBe("These boots finish the look, no sandals needed.");
  expect(groundOutfitText("The heels finish the look, no sandals needed.", pieces)).toBe("");
});
it("requires evidence for every positive technical property mentioned",()=>{
  const shoe={name:"Field boots",role:"footwear",aiMetadata:{verifiedPerformance:{waterproof:true}}};
  expect(unsupportedOutfitClaim("Field boots are waterproof and have good traction.",[shoe])).toBe(true);
  expect(unsupportedOutfitClaim("Field boots are waterproof and have good traction.",[{...shoe,aiMetadata:{verifiedPerformance:{waterproof:true,traction:true}}}])).toBe(false);
});
