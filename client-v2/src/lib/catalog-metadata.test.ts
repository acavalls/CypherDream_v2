import { describe, expect, it } from "vitest";
import {
  ANATOMY_CODES,
  CODE_SYSTEMS,
  SEX_CODES,
  hashMetadata,
  stableStringify,
  validateMetadata,
  type DatasetMetadata,
} from "./catalog-metadata";

const GENOMICS = {
  schemaVersion: "1.0",
  type: "genomics",
  format: "VCF",
  sex: SEX_CODES[1],
} as const;

const IMAGING = {
  schemaVersion: "1.0",
  type: "imaging",
  format: "DICOM",
  modality: {
    system: CODE_SYSTEMS.dicom,
    code: "XR",
    display: "X-ray",
  },
  anatomy: ANATOMY_CODES[1],
  device: { manufacturer: "Shimadzu" },
} as const;

describe("validateMetadata", () => {
  it("accepts standard genomics metadata", () => {
    expect(validateMetadata(GENOMICS)).toEqual([]);
  });

  it("accepts standard imaging metadata", () => {
    expect(validateMetadata(IMAGING)).toEqual([]);
  });

  it("requires the schema version", () => {
    expect(
      validateMetadata({ ...GENOMICS, schemaVersion: "2.0" })
    ).toContain('metadata.schemaVersion must be "1.0"');
  });

  it("rejects legacy genomics labels", () => {
    expect(
      validateMetadata({ ...GENOMICS, format: "BAM-FILE" })
    ).toContain("metadata.format must be BAM, CRAM or VCF");
  });

  it("requires a coded sex with the FHIR system", () => {
    const errors = validateMetadata({ ...GENOMICS, sex: "Female" });
    expect(errors).toContain("metadata.sex must be a coded object");

    const wrongSystem = validateMetadata({
      ...GENOMICS,
      sex: { system: "x", code: "female", display: "Female" },
    });
    expect(wrongSystem).toContain(
      `metadata.sex.system must be ${CODE_SYSTEMS.administrativeGender}`
    );
  });

  it("rejects an unsupported sex code", () => {
    const errors = validateMetadata({
      ...GENOMICS,
      sex: {
        system: CODE_SYSTEMS.administrativeGender,
        code: "Male",
        display: "Male",
      },
    });
    expect(errors).toContain("metadata.sex.code is not a supported value");
  });

  it("rejects a negative age", () => {
    expect(validateMetadata({ ...GENOMICS, age: -1 })).toContain(
      "metadata.age must be a non-negative integer"
    );
  });

  it("requires imaging anatomy", () => {
    const errors = validateMetadata({ ...IMAGING, anatomy: undefined });
    expect(errors).toContain("metadata.anatomy must be a coded object");
  });

  it("rejects an unsupported device manufacturer", () => {
    const errors = validateMetadata({
      ...IMAGING,
      device: { manufacturer: "Other" },
    });
    expect(errors).toContain("metadata.device.manufacturer is not supported");
  });
});

describe("stableStringify and hashMetadata", () => {
  it("sorts keys recursively", () => {
    expect(stableStringify({ b: 1, a: { d: 2, c: [3, 1] } })).toBe(
      '{"a":{"c":[3,1],"d":2},"b":1}'
    );
  });

  it("produces the same hash regardless of key order", () => {
    const reordered = {
      sex: GENOMICS.sex,
      format: GENOMICS.format,
      type: GENOMICS.type,
      schemaVersion: GENOMICS.schemaVersion,
    } as unknown as DatasetMetadata;
    expect(hashMetadata(reordered)).toBe(
      hashMetadata(GENOMICS as unknown as DatasetMetadata)
    );
  });

  it("changes the hash when metadata changes", () => {
    const bam = { ...GENOMICS, format: "BAM" } as unknown as DatasetMetadata;
    expect(hashMetadata(bam)).not.toBe(
      hashMetadata(GENOMICS as unknown as DatasetMetadata)
    );
  });

  it("returns an empty hash for null metadata", () => {
    expect(hashMetadata(null)).toBe("");
  });
});
