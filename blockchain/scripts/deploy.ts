import { ethers } from "hardhat";

// Despliegue del Marketplace portado (Solidity 0.8) en la red local.
// El desplegador nace admin y propietario (equivalencia RN-01, test
// c01-roles del árbitro).
async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Desplegador:", deployer.address);

  const Marketplace = await ethers.getContractFactory("Marketplace");
  const marketplace = await Marketplace.deploy();
  await marketplace.waitForDeployment();

  const address = await marketplace.getAddress();
  console.log("Marketplace desplegado en:", address);

  const admin = await marketplace.checkAdminStatus(deployer.address);
  const owner = await marketplace.checkMKOwnerStatus(deployer.address);
  console.log("Desplegador es admin:", admin);
  console.log("Desplegador es propietario:", owner);
  if (admin !== true || owner !== true) {
    throw new Error(
      "El desplegador no nace admin+propietario: equivale a violar RN-01"
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
