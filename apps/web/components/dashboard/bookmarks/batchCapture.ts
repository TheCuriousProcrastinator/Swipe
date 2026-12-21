import type { ZUploadResponse } from "@karakeep/shared/types/uploads";

export interface BatchCheckpoint {
  upload: ZUploadResponse | null;
  bookmarkId: string | null;
  createUncertain: boolean;
  duplicate: boolean;
  tagsDone: boolean;
  collectionDone: boolean;
  status: "queued" | "saving" | "saved" | "failed" | "uncertain" | "cancelled";
  error: string | null;
}

export function newBatchCheckpoint(): BatchCheckpoint {
  return {
    upload: null,
    bookmarkId: null,
    createUncertain: false,
    duplicate: false,
    tagsDone: false,
    collectionDone: false,
    status: "queued",
    error: null,
  };
}

interface BatchOperations {
  upload: () => Promise<ZUploadResponse>;
  beforeCreate?: (upload: ZUploadResponse) => Promise<void | { bookmarkId: string } | { cancel: true }>;
  create: (upload: ZUploadResponse) => Promise<{ id: string; alreadyExists?: boolean }>;
  recover: (upload: ZUploadResponse) => Promise<string | undefined>;
  tags: (bookmarkId: string) => Promise<void>;
  collect: (bookmarkId: string) => Promise<void>;
}

export async function saveBatchItem<T extends BatchCheckpoint>(
  item: T,
  operations: BatchOperations,
  publish: (item: T) => void,
): Promise<T> {
  if (item.status === "saved" || item.status === "cancelled") return item;

  let state: T = { ...item };

  function update(patch: Partial<BatchCheckpoint>) {
    state = { ...state, ...patch };
    publish(state);
  }

  update({ status: "saving", error: null });

  try {
    const upload = state.upload ?? await operations.upload();
    update({ upload });

    if (!state.bookmarkId) {
      if (state.createUncertain) {
        const existing = await operations.recover(upload);

        if (!existing) {
          throw new Error(
            "Creation could not be confirmed. Check your library before importing this file again.",
          );
        }

        update({
          bookmarkId: existing,
          createUncertain: false,
        });
      } else {
        const decision = await operations.beforeCreate?.(upload);
        if (decision && "cancel" in decision) {
          update({ status: "cancelled", error: null });
          return state;
        }
        if (decision && "bookmarkId" in decision) {
          update({ bookmarkId: decision.bookmarkId, duplicate: true });
        } else {
        try {
          const result = await operations.create(upload);
          update({ bookmarkId: result.id, duplicate: !!result.alreadyExists });
        } catch (error) {
          update({ createUncertain: true });
          throw error;
        }
        }
      }
    }

    const bookmarkId = state.bookmarkId;
    if (!bookmarkId) throw new Error("Missing bookmark ID");

    if (!state.tagsDone) {
      await operations.tags(bookmarkId);
      update({ tagsDone: true });
    }

    if (!state.collectionDone) {
      await operations.collect(bookmarkId);
      update({ collectionDone: true });
    }

    update({ status: "saved", error: null });
  } catch (error) {
    update({
      status: state.createUncertain ? "uncertain" : "failed",
      error: error instanceof Error ? error.message : String(error),
    });
  }

  return state;
}
