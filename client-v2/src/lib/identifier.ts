const DATASET_ID_PATTERN = /^0x[0-9a-fA-F]{64}$/;
const ZERO_ID = `0x${"0".repeat(64)}`;

export function normalizeDatasetId(input: string): string {
  const text = input.trim();
  if (!DATASET_ID_PATTERN.test(text)) {
    throw new Error("Dataset ID must be 0x followed by 64 hex characters.");
  }
  const normalized = text.toLowerCase();
  if (normalized === ZERO_ID) {
    throw new Error("Dataset ID cannot be all zeros.");
  }
  return normalized;
}
