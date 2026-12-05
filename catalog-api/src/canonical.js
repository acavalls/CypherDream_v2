import {
  isAddress,
  isHexString,
  keccak256,
  toUtf8Bytes,
  verifyMessage,
} from "ethers";

const EVENT_TYPES = new Set([
  "PUBLISHED",
  "REACTIVATED",
  "PRICE_UPDATED",
  "REMOVED",
]);

const SYSTEMS = {
  sex: "http://hl7.org/fhir/administrative-gender",
  modality: "http://dicom.nema.org/resources/ontology/DCM",
  anatomy: "http://snomed.info/sct",
};

export function stableStringify(value) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }
  const keys = Object.keys(value).sort();
  return `{${keys
    .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
    .join(",")}}`;
}

export function hashMetadata(metadata) {
  if (metadata === null) return "";
  return keccak256(toUtf8Bytes(stableStringify(metadata)));
}

export function canonicalEvent(event) {
  return [
    "cypherdream-catalog-v1",
    `idempotencyKey:${event.idempotencyKey}`,
    `type:${event.type}`,
    `datasetId:${event.datasetId}`,
    `owner:${event.owner}`,
    `priceWei:${event.priceWei}`,
    `active:${event.active ? "true" : "false"}`,
    `metadataHash:${event.metadataHash}`,
    `blockNumber:${event.blockNumber}`,
    `transactionIndex:${event.transactionIndex}`,
    `logIndex:${event.logIndex}`,
    `txHash:${event.txHash}`,
  ].join("\n");
}

export function verifyOwnerSignature(event, signature) {
  if (typeof signature !== "string" || !signature.startsWith("0x")) {
    return false;
  }
  try {
    return (
      verifyMessage(canonicalEvent(event), signature).toLowerCase() ===
      event.owner.toLowerCase()
    );
  } catch {
    return false;
  }
}

function validateCode(code, label, system, errors) {
  if (!code || typeof code !== "object") {
    errors.push(`${label} must be a coded object`);
    return;
  }
  if (code.system !== system) {
    errors.push(`${label}.system must be ${system}`);
  }
  if (typeof code.code !== "string" || code.code.length === 0) {
    errors.push(`${label}.code must be a non-empty string`);
  }
  if (typeof code.display !== "string" || code.display.length === 0) {
    errors.push(`${label}.display must be a non-empty string`);
  }
}

function validateMetadata(metadata, errors) {
  if (!metadata || typeof metadata !== "object") {
    errors.push("metadata must be an object");
    return;
  }
  if (metadata.schemaVersion !== "1.0") {
    errors.push("metadata.schemaVersion must be \"1.0\"");
  }
  if (metadata.type === "genomics") {
    if (!["BAM", "CRAM", "VCF"].includes(metadata.format)) {
      errors.push("metadata.format must be BAM, CRAM or VCF");
    }
    validateCode(metadata.sex, "metadata.sex", SYSTEMS.sex, errors);
    if (
      metadata.sex &&
      metadata.sex.system === SYSTEMS.sex &&
      !["male", "female", "other", "unknown"].includes(metadata.sex.code)
    ) {
      errors.push("metadata.sex.code must be a FHIR AdministrativeGender");
    }
    if (
      metadata.age !== undefined &&
      (!Number.isInteger(metadata.age) || metadata.age < 0)
    ) {
      errors.push("metadata.age must be a non-negative integer");
    }
    if (
      metadata.country !== undefined &&
      typeof metadata.country !== "string"
    ) {
      errors.push("metadata.country must be a string");
    }
    return;
  }
  if (metadata.type === "imaging") {
    if (metadata.format !== "DICOM") {
      errors.push("metadata.format must be DICOM");
    }
    validateCode(metadata.modality, "metadata.modality", SYSTEMS.modality, errors);
    validateCode(metadata.anatomy, "metadata.anatomy", SYSTEMS.anatomy, errors);
    if (
      metadata.anatomy &&
      metadata.anatomy.system === SYSTEMS.anatomy &&
      !/^[0-9]+$/.test(metadata.anatomy.code ?? "")
    ) {
      errors.push("metadata.anatomy.code must be a SNOMED CT code");
    }
    if (metadata.device !== undefined) {
      if (
        !metadata.device ||
        typeof metadata.device.manufacturer !== "string" ||
        metadata.device.manufacturer.length === 0
      ) {
        errors.push("metadata.device.manufacturer must be a non-empty string");
      } else if (metadata.device.type !== undefined) {
        validateCode(
          metadata.device.type,
          "metadata.device.type",
          metadata.device.type.system ?? "",
          errors
        );
      }
    }
    if (
      metadata.resolution !== undefined &&
      typeof metadata.resolution !== "string"
    ) {
      errors.push("metadata.resolution must be a string");
    }
    return;
  }
  errors.push("metadata.type must be genomics or imaging");
}

export function validateEventShape(event) {
  const errors = [];
  if (!event || typeof event !== "object") {
    return ["event must be an object"];
  }
  if (!EVENT_TYPES.has(event.type)) {
    errors.push("event.type is invalid");
  }
  if (typeof event.idempotencyKey !== "string" || event.idempotencyKey.length === 0) {
    errors.push("event.idempotencyKey must be a non-empty string");
  }
  if (!isHexString(event.datasetId, 32)) {
    errors.push("event.datasetId must be 32 bytes");
  }
  if (!isAddress(event.owner)) {
    errors.push("event.owner must be an address");
  }
  if (typeof event.priceWei !== "string" || !/^[0-9]+$/.test(event.priceWei)) {
    errors.push("event.priceWei must be a decimal string");
  }
  if (typeof event.active !== "boolean") {
    errors.push("event.active must be boolean");
  }
  for (const field of ["blockNumber", "transactionIndex", "logIndex"]) {
    if (!Number.isInteger(event[field]) || event[field] < 0) {
      errors.push(`event.${field} must be a non-negative integer`);
    }
  }
  if (!isHexString(event.txHash, 32)) {
    errors.push("event.txHash must be 32 bytes");
  }

  const isPublish =
    event.type === "PUBLISHED" || event.type === "REACTIVATED";
  if (isPublish) {
    if (event.metadata === null || event.metadata === undefined) {
      errors.push("publication events require metadata");
    } else {
      validateMetadata(event.metadata, errors);
      if (event.metadataHash !== hashMetadata(event.metadata)) {
        errors.push("event.metadataHash does not match metadata");
      }
    }
    if (event.active !== true) {
      errors.push("publication events must be active");
    }
  } else {
    if (event.metadata !== null) {
      errors.push("non-publication events must have null metadata");
    }
    if (event.metadataHash !== "") {
      errors.push("non-publication events must have an empty metadataHash");
    }
  }

  if (event.type === "PRICE_UPDATED" && event.active !== true) {
    errors.push("price updates must be active");
  }
  if (event.type === "REMOVED") {
    if (event.active !== false) {
      errors.push("removal events must be inactive");
    }
    if (event.priceWei !== "0") {
      errors.push("removal events must have priceWei 0");
    }
  }
  return errors;
}
