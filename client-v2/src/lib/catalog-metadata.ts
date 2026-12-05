import { keccak256, toUtf8Bytes } from "ethers";

export interface Code {
  system: string;
  code: string;
  display: string;
}

export interface GenomicsMetadata {
  schemaVersion: "1.0";
  type: "genomics";
  format: "BAM" | "CRAM" | "VCF";
  sex: Code;
  age?: number;
  country?: string;
}

export interface ImagingMetadata {
  schemaVersion: "1.0";
  type: "imaging";
  format: "DICOM";
  modality: Code;
  anatomy: Code;
  device?: {
    manufacturer: "Shimadzu" | "LG Biocare";
    type?: Code;
  };
  resolution?: string;
}

export type DatasetMetadata = GenomicsMetadata | ImagingMetadata;

export const CODE_SYSTEMS = {
  administrativeGender: "http://hl7.org/fhir/administrative-gender",
  dicom: "http://dicom.nema.org/resources/ontology/DCM",
  snomed: "http://snomed.info/sct",
} as const;

export const GENOMICS_FORMATS = ["BAM", "CRAM", "VCF"] as const;

export const SEX_CODES: readonly Code[] = [
  {
    system: CODE_SYSTEMS.administrativeGender,
    code: "male",
    display: "Male",
  },
  {
    system: CODE_SYSTEMS.administrativeGender,
    code: "female",
    display: "Female",
  },
  {
    system: CODE_SYSTEMS.administrativeGender,
    code: "other",
    display: "Other",
  },
  {
    system: CODE_SYSTEMS.administrativeGender,
    code: "unknown",
    display: "Unknown",
  },
];

export const MODALITY_CODES: readonly Code[] = [
  { system: CODE_SYSTEMS.dicom, code: "XR", display: "X-ray" },
  { system: CODE_SYSTEMS.dicom, code: "PET", display: "PET" },
];

export const ANATOMY_CODES: readonly Code[] = [
  { system: CODE_SYSTEMS.snomed, code: "30021000", display: "Leg" },
  { system: CODE_SYSTEMS.snomed, code: "15776009", display: "Pancreas" },
];

export const DEVICE_MANUFACTURERS = ["Shimadzu", "LG Biocare"] as const;

export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return `{${keys
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(",")}}`;
}

export function hashMetadata(metadata: DatasetMetadata | null): string {
  if (metadata === null) return "";
  return keccak256(toUtf8Bytes(stableStringify(metadata)));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateCodeShape(
  value: unknown,
  label: string,
  errors: string[]
): void {
  if (!isRecord(value)) {
    errors.push(`${label} must be a coded object`);
    return;
  }
  if (typeof value.system !== "string" || value.system.length === 0) {
    errors.push(`${label}.system must be a non-empty string`);
  }
  if (typeof value.code !== "string" || value.code.length === 0) {
    errors.push(`${label}.code must be a non-empty string`);
  }
  if (typeof value.display !== "string" || value.display.length === 0) {
    errors.push(`${label}.display must be a non-empty string`);
  }
}

function validateCodedEnum(
  value: unknown,
  label: string,
  system: string,
  allowed: readonly Code[],
  errors: string[]
): void {
  validateCodeShape(value, label, errors);
  if (!isRecord(value)) return;
  if (value.system !== system) {
    errors.push(`${label}.system must be ${system}`);
    return;
  }
  if (
    typeof value.code === "string" &&
    !allowed.some((option) => option.code === value.code)
  ) {
    errors.push(`${label}.code is not a supported value`);
  }
}

function validateGenomics(
  metadata: Record<string, unknown>,
  errors: string[]
): void {
  if (
    typeof metadata.format !== "string" ||
    !GENOMICS_FORMATS.includes(
      metadata.format as (typeof GENOMICS_FORMATS)[number]
    )
  ) {
    errors.push("metadata.format must be BAM, CRAM or VCF");
  }
  validateCodedEnum(
    metadata.sex,
    "metadata.sex",
    CODE_SYSTEMS.administrativeGender,
    SEX_CODES,
    errors
  );
  if (
    metadata.age !== undefined &&
    (!Number.isInteger(metadata.age) || (metadata.age as number) < 0)
  ) {
    errors.push("metadata.age must be a non-negative integer");
  }
  if (
    metadata.country !== undefined &&
    typeof metadata.country !== "string"
  ) {
    errors.push("metadata.country must be a string");
  }
}

function validateImaging(
  metadata: Record<string, unknown>,
  errors: string[]
): void {
  if (metadata.format !== "DICOM") {
    errors.push("metadata.format must be DICOM");
  }
  validateCodedEnum(
    metadata.modality,
    "metadata.modality",
    CODE_SYSTEMS.dicom,
    MODALITY_CODES,
    errors
  );
  validateCodedEnum(
    metadata.anatomy,
    "metadata.anatomy",
    CODE_SYSTEMS.snomed,
    ANATOMY_CODES,
    errors
  );
  if (metadata.device !== undefined) {
    if (!isRecord(metadata.device)) {
      errors.push("metadata.device must be an object");
    } else {
      if (
        typeof metadata.device.manufacturer !== "string" ||
        !DEVICE_MANUFACTURERS.includes(
          metadata.device.manufacturer as (typeof DEVICE_MANUFACTURERS)[number]
        )
      ) {
        errors.push("metadata.device.manufacturer is not supported");
      }
      if (metadata.device.type !== undefined) {
        validateCodeShape(
          metadata.device.type,
          "metadata.device.type",
          errors
        );
      }
    }
  }
  if (
    metadata.resolution !== undefined &&
    typeof metadata.resolution !== "string"
  ) {
    errors.push("metadata.resolution must be a string");
  }
}

export function validateMetadata(metadata: unknown): string[] {
  const errors: string[] = [];
  if (!isRecord(metadata)) {
    return ["metadata must be an object"];
  }
  if (metadata.schemaVersion !== "1.0") {
    errors.push('metadata.schemaVersion must be "1.0"');
  }
  if (metadata.type === "genomics") {
    validateGenomics(metadata, errors);
    return errors;
  }
  if (metadata.type === "imaging") {
    validateImaging(metadata, errors);
    return errors;
  }
  errors.push("metadata.type must be genomics or imaging");
  return errors;
}
