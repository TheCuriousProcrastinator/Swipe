interface CollectionRequest {
  bookmarkId: string;
  listId: string;
}

export interface BulkResult {
  succeeded: string[];
  failed: string[];
}

export async function runOrganizationBatch(
  ids: readonly string[],
  operation: (id: string) => Promise<unknown>,
  onProgress?: (processed: number, total: number) => void,
): Promise<BulkResult> {
  const uniqueIds = [...new Set(ids)];
  const result: BulkResult = {
    succeeded: [],
    failed: [],
  };

  // Keep server load predictable and isolate individual failures.
  for (const id of uniqueIds) {
    try {
      await operation(id);
      result.succeeded.push(id);
    } catch {
      result.failed.push(id);
    }

    onProgress?.(
      result.succeeded.length + result.failed.length,
      uniqueIds.length,
    );
  }

  return result;
}

export async function transferToCollection(
  bookmarkId: string,
  destinationId: string,
  sourceId: string | undefined,
  operations: {
    add: (request: CollectionRequest) => Promise<unknown>;
    remove: (request: CollectionRequest) => Promise<unknown>;
  },
) {
  if (!destinationId || destinationId === sourceId) {
    throw new Error("Choose a different destination collection.");
  }

  // The destination must be confirmed before removing the source.
  // Adding an existing membership is supported by the server.
  await operations.add({
    bookmarkId,
    listId: destinationId,
  });

  if (!sourceId) return;

  try {
    await operations.remove({
      bookmarkId,
      listId: sourceId,
    });
  } catch (error) {
    const response = error as {
      data?: { code?: string };
      message?: string;
    } | null;

    // A previous attempt may have removed the source successfully
    // before its response was lost.
    const alreadyAbsent =
      response?.data?.code === "BAD_REQUEST" &&
      response.message ===
        `Bookmark ${bookmarkId} is already not in list ${sourceId}`;

    if (!alreadyAbsent) throw error;
  }
}
