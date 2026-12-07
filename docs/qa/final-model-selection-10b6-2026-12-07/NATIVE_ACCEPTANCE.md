# Local iOS acceptance
A disposable iPhone 18 Pro running iOS 27.2 used the previously built Debug client, a separate Metro bundle and loopback Firebase emulators. The QA bridge drove the mounted chat screen and its real request handler. The provider served local recorded text only. All nine displayed turns matched the persisted text, card order and garment IDs in the emulator. No foreign IDs appeared. [Native receipt](evidence/native.json)

| Check | Result |
| --- | --- |
| Office to dinner | The scored office reply rendered one card, including the grey wool trousers, brown Chelsea boots and camel overcoat. [Screenshot](evidence/office.jpg) |
| Contextual shopping refusal | The selected office outfit remained active. The next reply acknowledged the refusal without generation or catalog lookup. |
| Exact selection, edit and undo | An archived three-look reply provided the same middle look as the frozen history. The middle selection used zero upstream requests. A newly scored response changed only brown boots to black boots. Undo used zero requests and restored the original five garment identities. The serialized order after undo differed. |
| Constructive critique | Native retrieval excluded the brown boots in the first recorded answer. The validator rejected it and a **local synthetic repair** supplied the displayed fallback. That card is not credited as the scored answer. A second recorded answer with eligible black boots rendered and persisted in one local fixture call. [Screenshot](evidence/critique.jpg) |
| Wet-weather advice | One recorded response rendered warm layers and the boot-waterproofing caveat. Garment IDs matched the persisted card. [Screenshot](evidence/weather.jpg) |
| Account transitions and retry | The mounted app switched to G (320 items), B (10), and A (31). Disconnecting caused the privacy gate to unmount chat. Tapping “Retry privacy settings” restored A's chat and its 31 items without restarting. |

There were no live provider calls for native testing. This was recorded replay with synthetic garments and no garment photographs. It does not measure device performance, establish real fit, or validate production connectivity. All temporary services stopped, all 17 checked ports returned to their prior state, the disposable simulator was deleted and the original simulator remained booted. [Restoration receipt](evidence/cleanup.json)
