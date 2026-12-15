import { beginAccountDeletion } from "./accountDeletionJob";
import { isPersonalStaging } from "./personalStaging";

const mockTx = {
  get: jest.fn(async () => ({ exists: false, get: () => undefined })),
  create: jest.fn(),
  update: jest.fn(),
};
jest.mock("./personalStaging", () => ({ isPersonalStaging: jest.fn() }));
jest.mock("./accountLifecycle", () => ({ deletionRef: () => ({ get: async () => ({exists: false}) }) }));
jest.mock("firebase-admin/auth", () => ({ getAuth: () => ({getUser: async () => ({providerData: []})}) }));
jest.mock("firebase-admin/firestore", () => ({
  ...jest.requireActual("firebase-admin/firestore"),
  getFirestore: () => ({doc: (path: string) => ({path}), runTransaction: (run: (tx: unknown) => unknown) => run(mockTx)}),
}));

it.each([true, false])("closes staging item uploads in the acceptance transaction only when staging=%s", async (staging) => {
  jest.mocked(isPersonalStaging).mockReturnValue(staging);
  await beginAccountDeletion("tester", false);
  expect(mockTx.create).toHaveBeenCalledTimes(1);
  if (staging) {
    expect(mockTx.update).toHaveBeenCalledWith({path: "stagingMembers/tester"}, {itemUploadsEnabled: false});
  } else {
    expect(mockTx.update).not.toHaveBeenCalled();
  }
});
