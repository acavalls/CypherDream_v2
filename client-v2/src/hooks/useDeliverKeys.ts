import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/session";
import { usePaused, assertMarketActive } from "@/hooks/usePaused";
import { createSignedContract } from "@/lib/contract";
import { encryptToPublicKey } from "@/lib/delivery-crypto";

// S-05 seller delivery (FR-001/FR-003/FR-005; c04 RN-22/RN-24/RN-25).
//
// The seller re-enters the IV and the key it saved when publishing (S-07).
// They are encrypted separately to the buyer's uncompressed secp256k1
// public key and stored on-chain with passwordUpload. The seller never
// persists the secrets (A-14); the buyer's public key is a UI guard only,
// the contract remains the last line of defence.

const IV_BYTES = 16;
const KEY_BYTES = 32;

export interface DeliverKeysInput {
  id: string;
  buyer: string;
  ivHex: string;
  keyHex: string;
}

export interface DeliverKeysResult {
  txHash: string;
}

export function errorMessage(error: unknown): string {
  if (error && typeof error === "object") {
    const short = (error as { shortMessage?: unknown }).shortMessage;
    if (typeof short === "string" && short.length > 0) return short;
    const reason = (error as { reason?: unknown }).reason;
    if (typeof reason === "string" && reason.length > 0) return reason;
  }
  if (error instanceof Error && error.message) return error.message;
  return String(error);
}

function parseSecret(hex: string, bytes: number, label: string): Uint8Array {
  const value = hex.trim().replace(/^0x/i, "");
  if (value.length !== bytes * 2 || !/^[0-9a-fA-F]+$/.test(value)) {
    throw new Error(
      `${label} must be ${bytes} bytes of hexadecimal (${bytes * 2} characters); received ${value.length}.`
    );
  }
  const output = new Uint8Array(bytes);
  for (let index = 0; index < bytes; index += 1) {
    output[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);
  }
  return output;
}

export function useDeliverKeys() {
  const session = useSession();
  const paused = usePaused();
  const queryClient = useQueryClient();

  return useMutation<DeliverKeysResult, Error, DeliverKeysInput>({
    mutationFn: async ({ id, buyer, ivHex, keyHex }: DeliverKeysInput) => {
      if (!session.canWrite || !session.signer) {
        throw new Error("Connect a wallet to deliver these keys.");
      }
      assertMarketActive(paused.state);

      let iv: Uint8Array | undefined;
      let key: Uint8Array | undefined;
      try {
        iv = parseSecret(ivHex, IV_BYTES, "IV");
        key = parseSecret(keyHex, KEY_BYTES, "Key");
        const contract = createSignedContract(session.signer);
        const publicKey = String(await contract.getPublicKey(buyer)).trim();
        if (publicKey === "" || /^0x$/i.test(publicKey)) {
          throw new Error(
            "The buyer has not registered a public key yet; the keys cannot be delivered."
          );
        }

        const encryptedIV = await encryptToPublicKey(publicKey, iv);
        const encryptedKey = await encryptToPublicKey(publicKey, key);

        const tx = await contract.passwordUpload(
          buyer,
          id,
          encryptedIV,
          encryptedKey
        );
        const receipt = await tx.wait();
        if (!receipt || Number(receipt.status) !== 1) {
          throw new Error("The key delivery transaction reverted.");
        }
        return { txHash: tx.hash };
      } catch (caught) {
        throw new Error(errorMessage(caught));
      } finally {
        iv?.fill(0);
        key?.fill(0);
      }
    },
    onSuccess: (_result, { id }) => {
      void queryClient.invalidateQueries({ queryKey: ["seller-sales"] });
      void queryClient.invalidateQueries({ queryKey: ["buyer-datasets"] });
      void queryClient.invalidateQueries({ queryKey: ["dataset-chain", id] });
    },
  });
}
