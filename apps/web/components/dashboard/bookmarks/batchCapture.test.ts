import { describe, expect, it, vi } from "vitest";
import { newBatchCheckpoint, saveBatchItem } from "./batchCapture";

function makeOperations() {
  return {
    upload: vi.fn(async () => ({
      assetId: "asset-1",
      fileName: "image.png",
      contentType: "image/png",
      size: 100,
    })),
    create: vi.fn(async (): Promise<{id:string; alreadyExists?:boolean}> => ({id:"bookmark-1"})),
    recover: vi.fn(async (): Promise<string | undefined> => undefined),
    tags: vi.fn(async () => {}),
    collect: vi.fn(async () => {}),
  };
}

describe("batch capture", () => {
  it("preserves exact duplicate outcome across collection retry", async () => {
    const ops = makeOperations();
    ops.create.mockResolvedValueOnce({id:"original", alreadyExists:true});
    ops.collect.mockRejectedValueOnce(new Error("retry"));
    const failed = await saveBatchItem(newBatchCheckpoint(), ops, () => {});
    const saved = await saveBatchItem(failed, ops, () => {});
    expect(saved).toMatchObject({status:"saved", duplicate:true, bookmarkId:"original"});
    expect(ops.create).toHaveBeenCalledTimes(1);
    expect(ops.collect).toHaveBeenCalledWith("original");
  });
  it("reuses an existing piece without creating another", async () => {
    const ops = {...makeOperations(), beforeCreate: async () => ({bookmarkId:"existing"})};
    const result=await saveBatchItem(newBatchCheckpoint(),ops,()=>{});
    expect(result.status).toBe("saved");
    expect(result.duplicate).toBe(true);
    expect(ops.create).not.toHaveBeenCalled();
    expect(ops.collect).toHaveBeenCalledWith("existing");
  });
  it("does not retry a cancelled comparison", async () => {
    const ops = {...makeOperations(), beforeCreate: async () => ({cancel:true as const})};
    const result=await saveBatchItem(newBatchCheckpoint(),ops,()=>{});
    expect(result.status).toBe("cancelled");
    await saveBatchItem(result,ops,()=>{});
    expect(ops.create).not.toHaveBeenCalled();
    expect(ops.collect).not.toHaveBeenCalled();
    expect(ops.upload).toHaveBeenCalledTimes(1);
  });
  it("retries failed preflight without repeating upload or marking creation uncertain", async () => {
    const ops = { ...makeOperations(), beforeCreate: vi.fn(async () => {}) };
    ops.beforeCreate.mockRejectedValueOnce(new Error("Preflight failed"));
    const failed = await saveBatchItem(newBatchCheckpoint(), ops, () => {});
    expect(failed.status).toBe("failed");
    expect(failed.createUncertain).toBe(false);
    expect(ops.create).not.toHaveBeenCalled();
    const result = await saveBatchItem(failed, ops, () => {});
    expect(result.status).toBe("saved");
    expect(ops.upload).toHaveBeenCalledTimes(1);
    expect(ops.beforeCreate).toHaveBeenCalledTimes(2);
    expect(ops.create).toHaveBeenCalledTimes(1);
  });
  it("saves each successful item only once", async () => {
    const ops = makeOperations();
    const result = await saveBatchItem(
      newBatchCheckpoint(), ops, () => {},
    );

    expect(result.status).toBe("saved");

    await saveBatchItem(result, ops, () => {});

    expect(ops.upload).toHaveBeenCalledTimes(1);
    expect(ops.create).toHaveBeenCalledTimes(1);
  });

  it("retries an upload that failed before creation", async () => {
    const ops = makeOperations();

    ops.upload.mockRejectedValueOnce(new Error("Upload failed"));

    const failed = await saveBatchItem(
      newBatchCheckpoint(), ops, () => {},
    );

    expect(failed.status).toBe("failed");
    expect(ops.create).not.toHaveBeenCalled();

    const result = await saveBatchItem(failed, ops, () => {});

    expect(result.status).toBe("saved");
    expect(ops.create).toHaveBeenCalledTimes(1);
  });

  it("does not recreate an item when tagging fails", async () => {
    const ops = makeOperations();

    ops.tags.mockRejectedValueOnce(new Error("Tagging failed"));

    const failed = await saveBatchItem(
      newBatchCheckpoint(), ops, () => {},
    );

    expect(failed.bookmarkId).toBe("bookmark-1");

    const result = await saveBatchItem(failed, ops, () => {});

    expect(result.status).toBe("saved");
    expect(ops.upload).toHaveBeenCalledTimes(1);
    expect(ops.create).toHaveBeenCalledTimes(1);
    expect(ops.tags).toHaveBeenCalledTimes(2);
  });

  it("preserves completed tags when collection assignment fails", async () => {
    const ops = makeOperations();

    ops.collect.mockRejectedValueOnce(new Error("Collection failed"));

    const failed = await saveBatchItem(
      newBatchCheckpoint(), ops, () => {},
    );

    const result = await saveBatchItem(failed, ops, () => {});

    expect(result.status).toBe("saved");
    expect(ops.create).toHaveBeenCalledTimes(1);
    expect(ops.tags).toHaveBeenCalledTimes(1);
    expect(ops.collect).toHaveBeenCalledTimes(2);
  });

  it("does not repeat uncertain bookmark creation", async () => {
    const ops = makeOperations();

    ops.create.mockRejectedValueOnce(new Error("Connection lost"));

    const uncertain = await saveBatchItem(
      newBatchCheckpoint(), ops, () => {},
    );

    expect(uncertain.status).toBe("uncertain");

    const result = await saveBatchItem(uncertain, ops, () => {});

    expect(result.status).toBe("uncertain");
    expect(ops.create).toHaveBeenCalledTimes(1);
  });

  it("recovers a bookmark whose creation response was lost", async () => {
    const ops = makeOperations();

    ops.create.mockRejectedValueOnce(new Error("Connection lost"));
    ops.recover.mockResolvedValueOnce("recovered-bookmark");

    const uncertain = await saveBatchItem(
      newBatchCheckpoint(), ops, () => {},
    );

    const result = await saveBatchItem(uncertain, ops, () => {});

    expect(result.status).toBe("saved");
    expect(result.bookmarkId).toBe("recovered-bookmark");
    expect(ops.create).toHaveBeenCalledTimes(1);
  });
});
