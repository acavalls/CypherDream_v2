// Network timeouts for the S-05 delivery flow (FR-005/FR-015). Every
// delivery or dataset-read operation must fail in finite time with a
// visible message (A-17 reused); the timeout helper lives in
// dataset-config and is re-exported here so the delivery modules share a
// single configuration surface.
export {
  TimeoutError,
  CancelledError,
  visibleErrorMessage,
  withTimeout,
} from "./dataset-config";

export const DELIVER_TIMEOUT_MS = 120_000;
export const READ_TIMEOUT_MS = 120_000;
