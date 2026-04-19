/**
 * Generates docs/Supply_Chain_Management_Report.docx with screenshot placeholders.
 * Run: node scripts/generate-report-docx.js
 */
const fs = require("fs");
const path = require("path");
const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
} = require("docx");

function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.TITLE,
    spacing: { after: 400 },
    children: [new TextRun(text)],
  });
}

function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 240, after: 120 },
    children: [new TextRun(text)],
  });
}

function h3(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 200, after: 100 },
    children: [new TextRun(text)],
  });
}

function h4(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 160, after: 80 },
    children: [new TextRun(text)],
  });
}

function p(text, opts = {}) {
  return new Paragraph({
    spacing: { after: 120 },
    children: [new TextRun({ text, ...opts })],
  });
}

function mono(text) {
  return new Paragraph({
    spacing: { before: 80, after: 120 },
    shading: { fill: "F5F5F5" },
    indent: { left: 360 },
    children: [new TextRun({ text, font: "Consolas", size: 20 })],
  });
}

function placeholder(fig, description) {
  return new Paragraph({
    border: {
      top: { style: BorderStyle.SINGLE, size: 6, color: "999999" },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: "999999" },
      left: { style: BorderStyle.SINGLE, size: 6, color: "999999" },
      right: { style: BorderStyle.SINGLE, size: 6, color: "999999" },
    },
    shading: { fill: "FFF4E5" },
    spacing: { before: 120, after: 240 },
    indent: { left: 200, right: 200 },
    children: [
      new TextRun({ text: "[INSERT SCREENSHOT HERE]  ", bold: true, color: "C45911" }),
      new TextRun({ text: `${fig} — ${description}`, italics: true }),
    ],
  });
}

function tableRow(c1, c2) {
  return new TableRow({
    children: [
      new TableCell({
        width: { size: 4500, type: WidthType.DXA },
        children: [new Paragraph({ children: [new TextRun(c1)] })],
      }),
      new TableCell({
        width: { size: 4500, type: WidthType.DXA },
        children: [
          new Paragraph({
            children: [new TextRun({ text: c2, italics: c2.startsWith("_[") })],
          }),
        ],
      }),
    ],
  });
}

async function main() {
  const children = [
    h1("Supply Chain Management DApp — Project Report"),
    p("Student name: Hasnain Khurram", { bold: true }),
    p("Course / Assignment: Blockchain — Assignment 3"),
    p("Date: [fill in submission date]"),
    p(
      "Instructions: Replace each [INSERT SCREENSHOT HERE] box with your image in Word (Insert → Pictures). Keep figure labels (Figure A–N) in the caption or nearby text for your instructor."
    ),

    h2("1. Objective"),
    p(
      "[Write 3–5 sentences: decentralized supply chain on Polygon Amoy (chain 80002), transparency and tamper-proof on-chain history, roles manufacturer → distributor → retailer → consumer.]"
    ),

    h2("2. Tools and versions"),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        tableRow("Tool", "Version / note"),
        tableRow("Node.js", "_[e.g. 20.x]_"),
        tableRow("Hardhat", "_[from package.json]_"),
        tableRow("Solidity", "0.8.20"),
        tableRow("OpenZeppelin Contracts", "_[from package.json]_"),
        tableRow("React + Vite", "_[from frontend/package.json]_"),
        tableRow("Ethers.js", "_[from frontend/package.json]_"),
        tableRow("Network", "Polygon Amoy (chain ID 80002)"),
      ],
    }),

    h2("3. Smart contract summary"),
    p("File: contracts/hasnainkhurram_supplychain.sol"),
    p("Contract: HasnainKhurramSupplyChain"),
    p("Roles: Manufacturer, Distributor, Retailer, Customer (OpenZeppelin AccessControl)."),
    p("Product fields: unique ID, name, description, current owner, status (Manufactured / In Transit / Delivered)."),
    p(
      "Main functions: registerProduct, transferToDistributor, transferToRetailer, transferToCustomer, getProduct, getHistory."
    ),
    p("Audit trail: each action appends to on-chain history with timestamp."),

    h2("4. Step-by-step: compilation to deployment"),

    h3("4.1 Install dependencies (root)"),
    mono('cd "<your-project-path>"'),
    mono("npm install"),
    placeholder("Figure A", "Project folder structure (IDE or File Explorer)"),
    placeholder("Figure B", "Terminal after npm install completes successfully"),

    h3("4.2 Compile"),
    mono("npx hardhat compile"),
    placeholder("Figure C", "Hardhat compile success output"),

    h3("4.3 Test"),
    mono("npx hardhat test"),
    placeholder("Figure D", "Hardhat tests passing (e.g. 4 passing)"),

    h3("4.4 Environment variables"),
    p("Copy .env.example to .env in the project root. Set PRIVATE_KEY, AMOY_RPC_URL, and optionally POLYGONSCAN_API_KEY."),
    placeholder(
      "Figure E",
      ".env file with PRIVATE_KEY and secrets redacted (black bars); show AMOY_RPC_URL line"
    ),

    h3("4.5 Deploy to Polygon Amoy"),
    mono("npx hardhat run scripts/deploy.js --network polygonAmoy"),
    p("Contract address: 0x________________________________________________________________"),
    p("Deployment transaction hash: 0x________________________________________________________________"),
    placeholder("Figure F", "Terminal showing deployed contract address and deployment tx hash"),

    h3("4.6 Verify on Amoy Polygonscan (recommended)"),
    mono(
      'npx hardhat verify --network polygonAmoy <CONTRACT_ADDRESS> "<ADMIN>" "<MANUFACTURER>" "<DISTRIBUTOR>" "<RETAILER>" "<CUSTOMER>"'
    ),
    placeholder("Figure G", "Amoy Polygonscan — contract overview page for your address"),
    placeholder("Figure H", "Amoy Polygonscan — verified source code tab (if applicable)"),

    h3("4.7 Frontend configuration"),
    p("In frontend/.env set: VITE_CONTRACT_ADDRESS=0xYourDeployedAddress"),
    mono("cd frontend"),
    mono("npm install"),
    mono("npm run dev"),
    placeholder("Figure I", "MetaMask showing Polygon Amoy network (chain 80002)"),
    placeholder(
      "Figure J",
      "Browser — Supply Chain DApp with student name (Hasnain Khurram) visible and wallet connected"
    ),

    h2("5. Working of the system"),
    p(
      "[Describe in prose how the system works end-to-end. Suggested points: manufacturer registers product; transfers move ownership along distributor → retailer → customer; status updates; audit trail on-chain.]"
    ),
    p("1. Manufacturer registers (name + description); initial status Manufactured."),
    p("2. Manufacturer transfers to distributor; status In Transit."),
    p("3. Distributor transfers to retailer."),
    p("4. Retailer delivers to customer; status Delivered."),
    p("5. Anyone can call getProduct and getHistory for transparency."),
    placeholder("Figure K", "Register product form / transaction success in the web UI"),
    placeholder(
      "Figure L",
      "Lookup by product ID — details, current owner, status, and full audit trail table"
    ),
    placeholder("Figure M", "Transfer step(s) in the UI (pipeline progression)"),
    placeholder("Figure N (optional)", "Wrong network warning or Switch to Polygon Amoy (if demonstrated)"),

    h2("6. Summary"),
    p(
      "[2–3 sentences: what you built; deployed on Polygon Amoy; React + Ethers.js frontend talking to the contract.]"
    ),

    h2("Appendix — Explorer links"),
    p("Contract: https://amoy.polygonscan.com/address/<YOUR_CONTRACT_ADDRESS>"),
    p("Deployment transaction: https://amoy.polygonscan.com/tx/<YOUR_DEPLOYMENT_TX_HASH>"),
  ];

  const doc = new Document({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  const buf = await Packer.toBuffer(doc);
  const out = path.join(__dirname, "..", "docs", "Supply_Chain_Management_Report.docx");
  fs.writeFileSync(out, buf);
  console.log("Wrote:", out);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
