import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-ethers";

// Local development network (Hardhat Network) by default: phase (a)
// "no real money" of strategy A-35. The public testnet (Sepolia) will
// be added as the next step of the same stack.
const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.24",
    settings: {
      // Constantinople: the set of opcodes the referee EVM
      // (ethereumjs-vm 2.4.0, hardfork constantinople) can execute.
      // Avoids SELFBALANCE/CHAINID (Istanbul) in the bytecode.
      evmVersion: "constantinople",
      optimizer: {
        enabled: true,
      },
    },
  },
  networks: {
    hardhat: {
      chainId: 31337,
    },
  },
};

export default config;
