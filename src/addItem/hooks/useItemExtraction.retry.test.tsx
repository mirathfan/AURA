import { act, renderHook } from '@testing-library/react-native';
import { InteractionManager } from 'react-native';
import { uploadItemPhoto } from '../../lib/uploadImage';
import { useItemExtraction } from './useItemExtraction';
import { setDoc } from '@/src/lib/mediaFirestore';
jest.mock('../../lib/firebase', () => ({ db: {} }));
jest.mock('../../lib/items', () => ({ normalizeCategoryForStorage: (v: unknown) => v }));
jest.mock('../../lib/deleteItem', () => ({ requestItemDeletion: jest.fn() }));
jest.mock('../../lib/itemUploadLifecycle', () => ({ ensureUploadItem: jest.fn(), commitUploadedDraft: jest.fn() }));
jest.mock('../../lib/uploadImage', () => ({ uploadItemPhoto: jest.fn() }));
jest.mock('@/src/lib/mediaFirestore', () => ({ doc: (_: unknown, ...path: string[]) => ({ id: path[path.length - 1] }), collection: jest.fn(), getDoc: jest.fn(async () => ({ exists: () => true, data: () => ({ isDraft: true, draftState: 'draft' }) })), setDoc: jest.fn(), onSnapshot: jest.fn(() => jest.fn()) }));

test('opening or resetting an empty create form does not persist a blank closet draft', async () => {
  jest.clearAllMocks();
  const noop = jest.fn(), actions = new Proxy({}, {get: () => noop});
  const draft = {state: {}, actions, refs: {userEditedKeysRef: {current: new Set()}}};
  const photo = {state: {}, actions, refs: {syncedPreviewUriRef: {current: null}}};
  const session = {current: {sessionId: 'empty', requestId: 0, draftId: null, unsub: null}};
  const h = renderHook(() => useItemExtraction({uid:'owner',isEdit:false,draft,photo,createSessionRef:session,beginAsyncRequest:()=>({sessionId:'empty',requestId:0}),isActiveRequest:()=>true}));
  await act(async () => {await Promise.resolve();});
  expect(setDoc).not.toHaveBeenCalled();
  h.unmount();
});

test('a failed photo upload waits for explicit retry even when form renders again', async () => {
  jest.useFakeTimers();
  jest.spyOn(InteractionManager, 'runAfterInteractions').mockImplementation((callback: any) => { callback(); return { cancel: jest.fn(), then: jest.fn(), done: jest.fn() } as any; });
  (uploadItemPhoto as jest.Mock).mockRejectedValue(new Error('Synthetic upload rejection'));
  const noop = jest.fn();
  const session = { current: { sessionId: 's', requestId: 0, draftId: 'draft', unsub: null } };
  const actions = new Proxy({}, { get: () => noop });
  const draft = { state: {}, actions, refs: { userEditedKeysRef: { current: new Set() } } };
  const photo = { state: { pendingPhotoUri: 'file://fixture.png', originalPickedPhotoUri: 'file://fixture.png' }, actions, refs: { syncedPreviewUriRef: { current: null } } };
  const h = renderHook(({ edit }: { edit: number }) => useItemExtraction({ uid: 'owner', isEdit: false, draft, photo: { ...photo, edit }, createSessionRef: session, beginAsyncRequest: () => ({ sessionId: 's', requestId: 0 }), isActiveRequest: () => true }), { initialProps: { edit: 0 } });
  const settle = async () => { await act(async () => { jest.advanceTimersByTime(2000); for (let n = 0; n < 15; n++) await Promise.resolve(); }); };
  await settle(); expect(uploadItemPhoto).toHaveBeenCalledTimes(1);
  h.rerender({ edit: 1 }); await settle(); h.rerender({ edit: 2 }); await settle();
  expect(uploadItemPhoto).toHaveBeenCalledTimes(1);
  act(() => h.result.current.actions.retryAutofill()); await settle();
  expect(uploadItemPhoto).toHaveBeenCalledTimes(2);
  h.unmount(); jest.useRealTimers(); jest.restoreAllMocks();
});
