// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";

/**
 * @title HasnainKhurramSupplyChain
 * @author Hasnain Khurram
 * @notice Supply chain tracking: Manufacturer → Distributor → Retailer → Customer (e.g. Polygon Amoy testnet).
 */
contract HasnainKhurramSupplyChain is AccessControl {
    bytes32 public constant MANUFACTURER_ROLE = keccak256("MANUFACTURER");
    bytes32 public constant DISTRIBUTOR_ROLE = keccak256("DISTRIBUTOR");
    bytes32 public constant RETAILER_ROLE = keccak256("RETAILER");
    bytes32 public constant CUSTOMER_ROLE = keccak256("CUSTOMER");

    enum Status {
        Manufactured,
        InTransit,
        Delivered
    }

    struct Product {
        string name;
        string description;
        address currentOwner;
        Status status;
        bool exists;
    }

    struct HistoryEntry {
        address fromAddr;
        address toAddr;
        Status status;
        uint256 timestamp;
        string action;
    }

    uint256 private _nextProductId;

    mapping(uint256 productId => Product) private _products;
    mapping(uint256 productId => HistoryEntry[]) private _history;

    /// @notice Fixed pipeline addresses (set at deployment).
    address public immutable distributor;
    address public immutable retailer;
    address public immutable customer;

    event ProductRegistered(
        uint256 indexed productId,
        address indexed owner,
        string name
    );
    event ProductTransferred(
        uint256 indexed productId,
        address indexed from,
        address indexed to,
        Status status
    );

    /**
     * @param admin Account that receives DEFAULT_ADMIN_ROLE (can grant/revoke roles).
     * @param manufacturer Account with MANUFACTURER_ROLE (registers products).
     * @param distributor_ Pipeline distributor address (DISTRIBUTOR_ROLE).
     * @param retailer_ Pipeline retailer address (RETAILER_ROLE).
     * @param customer_ Pipeline customer address (CUSTOMER_ROLE).
     */
    constructor(
        address admin,
        address manufacturer,
        address distributor_,
        address retailer_,
        address customer_
    ) {
        require(admin != address(0), "admin zero");
        require(manufacturer != address(0), "manufacturer zero");
        require(distributor_ != address(0), "distributor zero");
        require(retailer_ != address(0), "retailer zero");
        require(customer_ != address(0), "customer zero");

        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(MANUFACTURER_ROLE, manufacturer);
        _grantRole(DISTRIBUTOR_ROLE, distributor_);
        _grantRole(RETAILER_ROLE, retailer_);
        _grantRole(CUSTOMER_ROLE, customer_);

        distributor = distributor_;
        retailer = retailer_;
        customer = customer_;
    }

    /// @notice Only a manufacturer can register a new product; initial owner is the caller.
    function registerProduct(
        string calldata name_,
        string calldata description_
    ) external onlyRole(MANUFACTURER_ROLE) returns (uint256 productId) {
        require(bytes(name_).length > 0, "empty name");

        productId = ++_nextProductId;
        _products[productId] = Product({
            name: name_,
            description: description_,
            currentOwner: msg.sender,
            status: Status.Manufactured,
            exists: true
        });

        _appendHistory(
            productId,
            address(0),
            msg.sender,
            Status.Manufactured,
            "Registered"
        );

        emit ProductRegistered(productId, msg.sender, name_);
    }

    /// @notice Manufacturer (current holder) sends product to the fixed distributor address.
    function transferToDistributor(uint256 productId) external {
        Product storage p = _products[productId];
        require(p.exists, "no product");
        require(msg.sender == p.currentOwner, "not current owner");
        require(hasRole(MANUFACTURER_ROLE, msg.sender), "not manufacturer");
        require(p.status == Status.Manufactured, "bad status");

        address to = distributor;
        require(to != address(0), "distributor unset");

        p.currentOwner = to;
        p.status = Status.InTransit;

        _appendHistory(productId, msg.sender, to, p.status, "To distributor");
        emit ProductTransferred(productId, msg.sender, to, p.status);
    }

    /// @notice Distributor sends product to the fixed retailer address.
    function transferToRetailer(uint256 productId) external {
        Product storage p = _products[productId];
        require(p.exists, "no product");
        require(msg.sender == p.currentOwner, "not current owner");
        require(hasRole(DISTRIBUTOR_ROLE, msg.sender), "not distributor");

        address to = retailer;
        p.currentOwner = to;
        p.status = Status.InTransit;

        _appendHistory(productId, msg.sender, to, p.status, "To retailer");
        emit ProductTransferred(productId, msg.sender, to, p.status);
    }

    /// @notice Retailer delivers to the fixed customer address (final).
    function transferToCustomer(uint256 productId) external {
        Product storage p = _products[productId];
        require(p.exists, "no product");
        require(msg.sender == p.currentOwner, "not current owner");
        require(hasRole(RETAILER_ROLE, msg.sender), "not retailer");

        address to = customer;
        p.currentOwner = to;
        p.status = Status.Delivered;

        _appendHistory(productId, msg.sender, to, p.status, "To customer");
        emit ProductTransferred(productId, msg.sender, to, p.status);
    }

    function getProduct(
        uint256 productId
    )
        external
        view
        returns (
            string memory name_,
            string memory description_,
            address currentOwner,
            Status status,
            bool exists
        )
    {
        Product storage p = _products[productId];
        return (p.name, p.description, p.currentOwner, p.status, p.exists);
    }

    function getHistory(
        uint256 productId
    ) external view returns (HistoryEntry[] memory) {
        return _history[productId];
    }

    function nextProductId() external view returns (uint256) {
        return _nextProductId;
    }

    function _appendHistory(
        uint256 productId,
        address fromAddr,
        address toAddr,
        Status status_,
        string memory action
    ) private {
        _history[productId].push(
            HistoryEntry({
                fromAddr: fromAddr,
                toAddr: toAddr,
                status: status_,
                timestamp: block.timestamp,
                action: action
            })
        );
    }
}
