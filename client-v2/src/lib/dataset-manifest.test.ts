// @vitest-environment node
import { describe, expect, it } from "vitest";
import { buildManifest, validateManifest } from "./dataset-manifest";

const PARAMS = {
  seed: "vendedor-seed-1",
  partCount: 2,
  plaintextBytes: 30_000_001,
};

describe("buildManifest (FR-005/FR-006, A-15/P16b)", () => {
  it("builds the exact contract fields of dataset-format.md §2", () => {
    expect(buildManifest(PARAMS)).toEqual({
      schemaVersion: "1.0",
      seed: "vendedor-seed-1",
      encryption: {
        algorithm: "AES-256-GCM",
        keyBytes: 32,
        ivBytes: 16,
        tagBytes: 16,
        partSizeBytes: 30_000_000,
        partNamePattern: "part_%04d.txt",
        partCount: 2,
        plaintextBytes: 30_000_001,
      },
    });
  });

  it("keeps the seed literal and changes the JSON when only the seed changes", () => {
    const first = buildManifest(PARAMS);
    const second = buildManifest({ ...PARAMS, seed: "vendedor-seed-2" });
    expect(first.seed).toBe("vendedor-seed-1");
    expect(JSON.stringify(first)).not.toBe(JSON.stringify(second));
  });

  it("rejects an empty or whitespace-only seed", () => {
    expect(() => buildManifest({ ...PARAMS, seed: "" })).toThrow();
    expect(() => buildManifest({ ...PARAMS, seed: "   " })).toThrow();
  });

  it("never includes the key or the IV", () => {
    const json = JSON.stringify(buildManifest(PARAMS));
    expect(json).not.toContain('"key"');
    expect(json).not.toContain('"iv"');
    expect(json).not.toContain("keyHex");
    expect(json).not.toContain("ivBase");
    expect(json).toContain('"keyBytes":32');
    expect(json).toContain('"ivBytes":16');
  });

  it("accepts optional non-secret fields", () => {
    const manifest = buildManifest({
      ...PARAMS,
      generator: "cypherdream-client/0.1.0",
      createdAt: "2026-12-06T00:00:00.000Z",
    });
    expect(manifest.generator).toBe("cypherdream-client/0.1.0");
    expect(manifest.createdAt).toBe("2026-12-06T00:00:00.000Z");
  });

  it("rejects inconsistent part descriptors", () => {
    expect(() =>
      buildManifest({ ...PARAMS, partCount: 3 })
    ).toThrow();
    expect(() =>
      buildManifest({ ...PARAMS, plaintextBytes: 0, partCount: 0 })
    ).toThrow();
  });
});

describe("validateManifest (FR-005/FR-006)", () => {
  it("accepts a correctly built manifest", () => {
    const manifest = buildManifest(PARAMS);
    expect(validateManifest(manifest)).toEqual(manifest);
  });

  it("rejects null, wrong versions and wrong descriptors", () => {
    const manifest = buildManifest(PARAMS);
    expect(() => validateManifest(null)).toThrow();
    expect(() =>
      validateManifest({ ...manifest, schemaVersion: "2.0" })
    ).toThrow();
    expect(() => validateManifest({ ...manifest, seed: "" })).toThrow();
    expect(() =>
      validateManifest({
        ...manifest,
        encryption: { ...manifest.encryption, algorithm: "AES-128-GCM" },
      })
    ).toThrow();
    expect(() =>
      validateManifest({
        ...manifest,
        encryption: { ...manifest.encryption, keyBytes: 16 },
      })
    ).toThrow();
    expect(() =>
      validateManifest({
        ...manifest,
        encryption: { ...manifest.encryption, partCount: 3 },
      })
    ).toThrow();
    expect(() =>
      validateManifest({
        ...manifest,
        encryption: { ...manifest.encryption, partNamePattern: "part_%d.txt" },
      })
    ).toThrow();
  });

  it("rejects manifests that leak a key or an IV", () => {
    const manifest = buildManifest(PARAMS);
    expect(() => validateManifest({ ...manifest, key: "aa" })).toThrow();
    expect(() =>
      validateManifest({
        ...manifest,
        encryption: { ...manifest.encryption, iv: "bb" },
      })
    ).toThrow();
  });

  it("preserves optional non-secret fields after validation", () => {
    const manifest = buildManifest({
      ...PARAMS,
      generator: "cypherdream-client/0.1.0",
      createdAt: "2026-12-06T00:00:00.000Z",
    });
    expect(validateManifest(manifest)).toMatchObject({
      generator: "cypherdream-client/0.1.0",
      createdAt: "2026-12-06T00:00:00.000Z",
    });
  });
});
