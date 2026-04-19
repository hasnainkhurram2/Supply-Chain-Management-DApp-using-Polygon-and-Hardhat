const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const src = path.join(
  root,
  "artifacts/contracts/hasnainkhurram_supplychain.sol/HasnainKhurramSupplyChain.json"
);
const dest = path.join(root, "frontend/src/HasnainKhurramSupplyChain.json");

if (!fs.existsSync(src)) {
  console.error("Run `npx hardhat compile` first.");
  process.exit(1);
}
fs.copyFileSync(src, dest);
console.log("Copied ABI to frontend/src/HasnainKhurramSupplyChain.json");
