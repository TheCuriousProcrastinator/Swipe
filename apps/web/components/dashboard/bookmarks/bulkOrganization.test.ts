import { describe, expect, it, vi } from "vitest";

import {
  runOrganizationBatch,
  transferToCollection,
} from "./bulkOrganization";

describe("bulk organization", () => {
  it("deduplicates the selected elements", async () => {
    const operation = vi.fn().mockResolvedValue(undefined);

    const result = await runOrganizationBatch(
      ["a", "a", "b"],
      operation,
    );

    expect(operation).toHaveBeenCalledTimes(2);
    expect(result.succeeded).toEqual(["a", "b"]);
  });

  it("continues after individual failures", async () => {
    const result = await runOrganizationBatch(
      ["a", "b", "c"],
      async (id) => {
        if (id === "b") throw new Error("Failed");
      },
    );

    expect(result.succeeded).toEqual(["a", "c"]);
    expect(result.failed).toEqual(["b"]);
  });

  it("reports progress for successful and failed items", async () => {
    const progress = vi.fn();

    await runOrganizationBatch(
      ["a", "b"],
      async (id) => {
        if (id === "a") throw new Error("Failed");
      },
      progress,
    );

    expect(progress.mock.calls).toEqual([[1, 2], [2, 2]]);
  });

  it("adds without removing when copying membership", async () => {
    const add = vi.fn().mockResolvedValue(undefined);
    const remove = vi.fn();

    await transferToCollection("a", "target", undefined, {
      add,
      remove,
    });

    expect(add).toHaveBeenCalledWith({
      bookmarkId: "a",
      listId: "target",
    });
    expect(remove).not.toHaveBeenCalled();
  });

  it("adds to the destination before removing the source", async () => {
    const steps: string[] = [];

    await transferToCollection("a", "target", "source", {
      add: async () => { steps.push("add"); },
      remove: async () => { steps.push("remove"); },
    });

    expect(steps).toEqual(["add", "remove"]);
  });

  it("does not remove anything if adding fails", async () => {
    const remove = vi.fn();

    await expect(
      transferToCollection("a", "target", "source", {
        add: async () => { throw new Error("Failed"); },
        remove,
      }),
    ).rejects.toThrow("Failed");

    expect(remove).not.toHaveBeenCalled();
  });

  it("rejects a move into the same collection", async () => {
    const add = vi.fn();
    const remove = vi.fn();

    await expect(
      transferToCollection("a", "source", "source", {
        add,
        remove,
      }),
    ).rejects.toThrow();

    expect(add).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  it("recognizes a source already removed by an earlier attempt", async () => {
    await expect(
      transferToCollection("a", "target", "source", {
        add: async () => {},
        remove: async () => {
          throw {
            data: { code: "BAD_REQUEST" },
            message: "Bookmark a is already not in list source",
          };
        },
      }),
    ).resolves.toBeUndefined();
  });

  it("does not hide other removal failures", async () => {
    await expect(
      transferToCollection("a", "target", "source", {
        add: async () => {},
        remove: async () => {
          throw new Error("Permission denied");
        },
      }),
    ).rejects.toThrow("Permission denied");
  });
});
