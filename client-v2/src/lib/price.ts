import { formatUnits, parseUnits } from "ethers";

const DECIMALS = 18;
const MAX_UINT256 = 2n ** 256n - 1n;

export function parseEthToWei(input: string): bigint {
  const text = input.trim();
  if (text.length === 0) {
    throw new Error("Price cannot be empty.");
  }
  if (!/^[0-9.]+$/.test(text) || !/[0-9]/.test(text)) {
    throw new Error("Enter a price in ETH (up to 18 decimals).");
  }
  const dots = text.split(".").length - 1;
  if (dots > 1) {
    throw new Error("Enter a price in ETH (up to 18 decimals).");
  }
  const [whole, fraction = ""] = text.split(".");
  if (fraction.length > DECIMALS) {
    throw new Error("Price cannot have more than 18 decimals.");
  }
  const normalized = `${whole === "" ? "0" : whole}${
    fraction === "" ? "" : `.${fraction}`
  }`;
  const wei = parseUnits(normalized, DECIMALS);
  if (wei > MAX_UINT256) {
    throw new Error("Price is too large.");
  }
  return wei;
}

export function formatWeiToEth(wei: bigint): string {
  const text = formatUnits(wei, DECIMALS);
  if (!text.includes(".")) return text;
  return text.replace(/\.?0+$/, "");
}
