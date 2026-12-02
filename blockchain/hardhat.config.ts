import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-ethers";

// Red local de desarrollo (Hardhat Network) por defecto: fase (a) «sin
// dinero real» de la estrategia A-35. La testnet pública (Sepolia) se
// añadirá como siguiente paso del mismo stack.
const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.24",
    settings: {
      // Constantinopla: el conjunto de opcodes que la EVM del árbitro
      // (ethereumjs-vm 2.4.0, hardfork constantinople) puede ejecutar.
      // Evita SELFBALANCE/CHAINID (Istanbul) en el bytecode.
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
