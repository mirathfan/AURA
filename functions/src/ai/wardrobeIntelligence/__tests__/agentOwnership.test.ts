import { assertOutfitItemsOwned } from "../agentOwnership";
const read=jest.fn(),doc=jest.fn((path:string)=>path);
jest.mock("firebase-admin/firestore",()=>({getFirestore:()=>({getAll:(...args:unknown[])=>read(...args),doc:(path:string)=>doc(path)})}));
beforeEach(()=>{read.mockReset();doc.mockClear();});
test("real closet IDs are read only under the authenticated user",async()=>{read.mockResolvedValue([{exists:true,get:()=>undefined}]);await assertOutfitItemsOwned("owner",["garment"]);expect(read).toHaveBeenCalledWith("users/owner/items/garment");});
test.each([{exists:false,get:()=>undefined},{exists:true,get:(key:string)=>key==="deletedAt"?123:undefined}])("rejects nonexistent or deleted ownership before actions",async snapshot=>{read.mockResolvedValue([snapshot]);await expect(assertOutfitItemsOwned("owner",["fake"])).rejects.toThrow(/no longer available/);});
test("rejects cross-path IDs before any read",async()=>{await expect(assertOutfitItemsOwned("owner",["../other/item"])).rejects.toThrow(/Invalid/);expect(read).not.toHaveBeenCalled();});
