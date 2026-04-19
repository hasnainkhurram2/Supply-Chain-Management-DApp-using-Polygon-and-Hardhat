const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();

  const admin = process.env.ADMIN_ADDRESS || deployer.address;
  const manufacturer = process.env.MANUFACTURER_ADDRESS || deployer.address;
  const distributor = process.env.DISTRIBUTOR_ADDRESS || deployer.address;
  const retailer = process.env.RETAILER_ADDRESS || deployer.address;
  const customer = process.env.CUSTOMER_ADDRESS || deployer.address;

  const Factory = await hre.ethers.getContractFactory("HasnainKhurramSupplyChain");
  const contract = await Factory.deploy(
    admin,
    manufacturer,
    distributor,
    retailer,
    customer
  );

  await contract.waitForDeployment();
  const address = await contract.getAddress();

  const deployTx = contract.deploymentTransaction();
  const txHash = deployTx ? deployTx.hash : "(unknown)";

  console.log("HasnainKhurramSupplyChain deployed to:", address);
  console.log("Deployment transaction hash:", txHash);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
