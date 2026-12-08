// The shared ClothingItem shape uses Timestamp only as a type. Resolve it
// against the installed server SDK when compiling without the mobile SDK.
export type { Timestamp } from "firebase-admin/firestore";
