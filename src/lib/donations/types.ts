// v3 step-by-step donation flow: food type, one photo each of the item, Nutrition Facts and ingredients, then a
// title and best-before date. Several items can be donated in one sitting; each is its own draft.
// 'expiry' only appears in drafts saved by an earlier variation; they still upload (the server allows at most 1)
export type PhotoKind = 'food' | 'nutrition_label' | 'ingredients' | 'expiry';

export type DraftPhoto = {
  ref: string; // key of the stored JPEG in local-db (blob on web, file on native)
  kind: PhotoKind;
};

export type DonationDraft = {
  id: string; // donation id, created when the form opens (crypto.randomUUID)
  itemName: string;
  foodTypeId: string | null;
  expiresOn: string | null; // YYYY-MM-DD
  // Legacy: the step flow no longer asks for a barcode. Drafts saved earlier still upload theirs
  barcode?: string;
  photos: DraftPhoto[];
  // "Is the item sealed?" on Item Details. Only a confirmation (No blocks the flow), never sent to the server;
  // undefined until answered, so drafts saved before the question existed ask again
  sealed?: boolean;
  createdAt?: number; // orders the items of a sitting; optional so older drafts still load
  // Set when a queued upload was rejected and the draft reopened (spec §8.3)
  serverError: { field: 'foodType' | null; message: string } | null;
  updatedAt: number;
};

// pending: waiting to upload; expired: rejected because the expiry date passed (offer Delete);
// needs_attention: rejected by another server check (reopen the draft to fix it)
export type QueueStatus = 'pending' | 'expired' | 'needs_attention';

export type QueueItem = {
  id: string; // same as draft.id
  draft: DonationDraft;
  status: QueueStatus;
  message: string | null; // last failure shown to the donor
  queuedAt: number;
};
