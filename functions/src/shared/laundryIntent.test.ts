import {handleLaundryIntent} from "./laundryIntent";
import type {Firestore} from "firebase-admin/firestore";
const items=[{id:"tee",name:"Burgundy Oversized Graphic Tee",primaryColor:"burgundy"},{id:"shoes",name:"White sneakers"},{id:"jeans1",name:"Black Jeans"},{id:"jeans2",name:"Black Jeans"}];
const ask=(message:string)=>handleLaundryIntent({uid:"owner",message,items,db:{} as Firestore});
test("remarks, exclusions, questions, corrections and negated commands never attempt persistence",async()=>{
  for(const s of ["An evening gallery opening: I want the burgundy graphic tee to lead, with generous proportions. My sneakers are still in the wash.",
    "My black jeans are in the laundry.","Don't use those jeans.","Are these jeans in the laundry?", "I just washed them.",
    "Actually, I meant the other pair.","Don't change anything yet.","Don't put the graphic tee in the laundry."]) {
    expect((await ask(s))?.presentation).not.toBe("laundry_confirmation");
  }
});
test("only an explicit instruction produces confirmation choices, with no fuzzy fallback",async()=>{
  const choice=await ask("Put these black jeans in the laundry.");
  expect(choice).toMatchObject({presentation:"laundry_confirmation",laundryAction:{matches:[{itemId:"jeans1"},{itemId:"jeans2"}]}});
  expect(await ask("Mark my white sneakers clean.")).toMatchObject({laundryAction:{matches:[{itemId:"shoes"}]}});
  expect((await ask("Mark my blue sneakers clean."))?.presentation).not.toBe("laundry_confirmation");
});
