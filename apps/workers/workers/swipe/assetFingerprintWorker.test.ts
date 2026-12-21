import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { fingerprintStream } from "./assetFingerprintWorker";

describe("historical asset fingerprints", () => {
  it("hashes identical bytes regardless of stream boundaries", async () => {
    const signal = new AbortController().signal;
    const a = await fingerprintStream(Readable.from([Buffer.from("abc")]), signal);
    const b = await fingerprintStream(Readable.from([Buffer.from("a"), Buffer.from("bc")]), signal);
    expect(a).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(b).toBe(a);
  });
  it("does not return a partial hash on cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(fingerprintStream(Readable.from([Buffer.from("abc")]), controller.signal)).rejects.toThrow();
  });
});
