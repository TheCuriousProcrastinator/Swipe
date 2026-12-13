import type { ZUploadResponse } from "@karakeep/shared/types/uploads";

export interface BatchCheckpoint {
  upload: ZUploadResponse | null;
  bookmarkId: string | null;
  createUncertain: boolean;
  tagsDone: boolean;
  collectionDone: boolean;
  status: "queued" | "saving" | "saved" | "failed" | "uncertain";
  error: string | null;
}

export function newBatchCheckpoint(): BatchCheckpoint {
  return {
    upload: null,
    bookmarkId: null,
    createUncertain: false,
    tagsDone: false,
    collectionDone: false,
    status: "queued",
    error: null,
  };
}

interface BatchOperations {
  upload: () => Promise<ZUploadResponse>;
  create: (upload: ZUploadResponse) => Promise<string>;
  recover: (upload: ZUploadResponse) => Promise<string | undefined>;
  tags: (bookmarkId: string) => Promise<void>;
  collect: (bookmarkId: string) => Promise<void>;
}

export async function saveBatchItem<T extends BatchCheckpoint>(
  item: T,
  operations: BatchOperations,
  publish: (item: T) => void,
): Promise<T> {
  if (item.status === "saved") return item;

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
        try {
          const bookmarkId = await operations.create(upload);
          update({ bookmarkId });
        } catch (error) {
          update({ createUncertain: true });
          throw error;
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
