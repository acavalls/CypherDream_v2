import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../..");

export const config = {
  databaseUrl:
    process.env.DATABASE_URL ??
    "postgres://demo:demo@127.0.0.1:5432/indice",
  port: Number(process.env.CATALOG_API_PORT ?? 3002),
  rpcUrl: process.env.RPC_URL ?? "http://127.0.0.1:8546",
  marketplaceAddress: process.env.MARKETPLACE_ADDRESS ?? "",
  chainId: Number(process.env.CHAIN_ID ?? 31337),
  artifactPath: path.join(
    repoRoot,
    "blockchain/artifacts/contracts/Marketplace.sol/Marketplace.json"
  ),
};
