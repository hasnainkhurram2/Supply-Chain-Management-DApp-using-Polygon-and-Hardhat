const { expect } = require("chai");
const hre = require("hardhat");

describe("HasnainKhurramSupplyChain", function () {
  async function deployFixture() {
    const [admin, manufacturer, distributor, retailer, customer, stranger] =
      await hre.ethers.getSigners();

    const Factory = await hre.ethers.getContractFactory("HasnainKhurramSupplyChain");
    const contract = await Factory.deploy(
      admin.address,
      manufacturer.address,
      distributor.address,
      retailer.address,
      customer.address
    );
    await contract.waitForDeployment();

    return { contract, admin, manufacturer, distributor, retailer, customer, stranger };
  }

  it("registers a product and records history", async function () {
    const { contract, manufacturer } = await deployFixture();

    await expect(
      contract.connect(manufacturer).registerProduct("Widget A", "Test widget")
    )
      .to.emit(contract, "ProductRegistered")
      .withArgs(1, manufacturer.address, "Widget A");

    const p = await contract.getProduct(1);
    expect(p.exists).to.equal(true);
    expect(p.name_).to.equal("Widget A");
    expect(p.description_).to.equal("Test widget");
    expect(p.currentOwner).to.equal(manufacturer.address);
    expect(p.status).to.equal(0n); // Manufactured

    const hist = await contract.getHistory(1);
    expect(hist.length).to.equal(1);
    expect(hist[0].action).to.equal("Registered");
  });

  it("runs full pipeline Manufacturer → Distributor → Retailer → Customer", async function () {
    const { contract, manufacturer, distributor, retailer, customer } =
      await deployFixture();

    await contract.connect(manufacturer).registerProduct("P1", "Desc");

    await contract.connect(manufacturer).transferToDistributor(1);
    let p = await contract.getProduct(1);
    expect(p.currentOwner).to.equal(distributor.address);
    expect(p.status).to.equal(1n); // InTransit

    await contract.connect(distributor).transferToRetailer(1);
    p = await contract.getProduct(1);
    expect(p.currentOwner).to.equal(retailer.address);

    await contract.connect(retailer).transferToCustomer(1);
    p = await contract.getProduct(1);
    expect(p.currentOwner).to.equal(customer.address);
    expect(p.status).to.equal(2n); // Delivered

    const hist = await contract.getHistory(1);
    expect(hist.length).to.equal(4);
  });

  it("reverts when non-manufacturer registers", async function () {
    const { contract, distributor } = await deployFixture();
    await expect(
      contract.connect(distributor).registerProduct("X", "Y")
    ).to.be.revertedWithCustomError(contract, "AccessControlUnauthorizedAccount");
  });

  it("reverts when wrong party transfers", async function () {
    const { contract, manufacturer, retailer } = await deployFixture();
    await contract.connect(manufacturer).registerProduct("P", "D");

    await expect(
      contract.connect(retailer).transferToDistributor(1)
    ).to.be.revertedWith("not current owner");
  });
});
