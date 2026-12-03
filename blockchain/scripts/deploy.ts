import { ethers } from "hardhat";

// Deployment of the ported Marketplace (Solidity 0.8) on the local network.
// The deployer is born admin and owner (RN-01 equivalence, referee
// test c01-roles).
async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  const Marketplace = await ethers.getContractFactory("Marketplace");
  const marketplace = await Marketplace.deploy();
  await marketplace.waitForDeployment();

  const address = await marketplace.getAddress();
  console.log("Marketplace deployed at:", address);

  const admin = await marketplace.checkAdminStatus(deployer.address);
  const owner = await marketplace.checkMKOwnerStatus(deployer.address);
  console.log("Deployer is admin:", admin);
  console.log("Deployer is owner:", owner);
  if (admin !== true || owner !== true) {
    throw new Error(
      "The deployer is not born admin+owner: equivalent to violating RN-01"
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
