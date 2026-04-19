require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

/** Polygon PoS Amoy testnet — chain ID 80002 */
const AMOY_CHAIN_ID = 80002;

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: { enabled: true, runs: 200 },
    },
  },
  networks: {
    hardhat: {},
    polygonAmoy: {
      url:
        process.env.AMOY_RPC_URL ||
        "https://rpc-amoy.polygon.technology",
      chainId: AMOY_CHAIN_ID,
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
    },
  },
  etherscan: {
    apiKey: {
      polygonAmoy: process.env.POLYGONSCAN_API_KEY || "",
    },
    customChains: [
      {
        network: "polygonAmoy",
        chainId: AMOY_CHAIN_ID,
        urls: {
          apiURL: "https://api-amoy.polygonscan.com/api",
          browserURL: "https://amoy.polygonscan.com",
        },
      },
    ],
  },
};
