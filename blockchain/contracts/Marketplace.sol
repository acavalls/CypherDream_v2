// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/*
 * Port of the Marketplace to Solidity 0.8 (contracts/Marketplace.sol,
 * Solidity ^0.4.24 + local zeppelin). Function names, events, parameters
 * and their order DO NOT change: the ABI must remain consumable by the
 * legacy client and by the characterization referee
 * (test/caracterizacion/contrato/c01-c07).
 *
 * Port changes (full checklist with evidence in
 * blockchain/test/portado/CHECKLIST-PORTADO.md):
 *  - `now` -> block.timestamp (Marketplace.sol:198, 267, 290, 311, 545).
 *  - `msg.sender.transfer(x)` -> `payable(msg.sender).transfer(x)`
 *    (Marketplace.sol:227, 242, 301, 316).
 *  - `constructor() public` -> OpenZeppelin 5 base with explicit
 *    owner (Marketplace.sol:39-42).
 *  - `constant` getters -> `view`; `.length--` -> `.pop()`.
 *  - Destructible REMOVED (S-09, decision P12, act 2026-11-18): the
 *    contract is no longer destructible and its balance cannot be
 *    drained (A-34 closed, A-47 eliminated).
 *  - Pausable: pause()/unpause() wrappers over _pause()/_unpause() of
 *    OpenZeppelin 5 (the Paused/Unpaused events change signature; no
 *    frozen test decodes them).
 *  - Arithmetic with native 0.8 overflow checks (decision §3).
 *
 * Phase 1 changes (spec 012, decisions P13 and P24, act 2026-11-18):
 *  - Vendor grant BY IDENTITY (P13, resolves A-11): requests no longer
 *    pile up (no duplicates, no zombies); approval/rejection operate on
 *    the ADDRESS, not on an index computed in the browser.
 *  - The grant requires a prior request and the list is purged with
 *    internal swap-delete (the index is computed by the contract).
 *  - P24: an admin can never become a vendor nor be granted vendor, and
 *    a vendor cannot be granted admin (guards on both grants; resolves
 *    A-41).
 *  - New `pendingRequest`; `DataOwnerStatusRequestRemoved` now carries
 *    the resolved address.
 */
contract Marketplace is Ownable, Pausable {

    // Maps and arrays definition: Permissions.
    mapping (address => bool) private administrators;
    mapping (address => bool) private dataOwnerStatus;
    mapping (address => bool) private pendingRequest;
    address[] private requestedDataOwnerStatus;

    // Maps and arrays definition: Marketplace.
    bytes32[] private registeredDatasetsId;
    mapping (address => bytes32[]) private datasetsByOwner;
    mapping (address => bytes32[]) private datasetsByBuyer;
    mapping (address => bool) private propietary;
    mapping (address => mapping (bytes32 => bool)) private rejected;
    mapping (address => mapping (bytes32 => bool)) private dataOwner;
    mapping (address => mapping (bytes32 => bool)) private allowWithdrawalbyDataPurchaser;
    mapping (address => mapping (bytes32 => bool)) private passwordSentbyDataOwner;
    mapping (address => mapping (bytes32 => string)) private encryptedIV;
    mapping (address => mapping (bytes32 => string)) private encryptedKey;
    mapping (address => mapping (bytes32 => address[])) private transactionsHistory;
    mapping (address => mapping (bytes32 => mapping ( address => bool) )) private transactionBalanceWithdraw;
    mapping (address => mapping (bytes32 => address)) private transactionsHistoryBuyer;
    mapping (address => mapping (bytes32 => mapping (address => Transaction))) private transactionStatus;
    mapping (address => mapping (bytes32 => mapping (address => speedBump))) private withdrawalCustodyOwner;
    mapping (address => mapping (bytes32 => mapping (address => speedBump))) private withdrawalCustodyBuyer;
    mapping (bytes32 => Dataset) private datasetById;
    mapping (bytes32 => address) private datasetOwner;
    mapping (bytes32 => bool) private datasetActive;
    mapping (bytes32 => uint256) private datasetOpenPurchases;
    mapping (address => bytes32[]) private datasetsByOwnerHistory;
    mapping (address => mapping (bytes32 => bool)) private datasetKnownByOwner;
    mapping (address => mapping (bytes32 => bool)) private dataBuyer;
    mapping (address => string) private publicKeys;
    mapping (address => bool) private publicKeyStatus;
    uint256 constant withdrawalWaitPeriod = 5 days;
    uint256 fees;

    // Constructor definition.
    constructor() Ownable(msg.sender) Pausable() {
        administrators[msg.sender] = true;
        propietary[msg.sender] = true;
    }

    // Custom modifiers definition.
    modifier onlyAdmin() {
        require(administrators[msg.sender] == true);
        _;
    }

    modifier onlyDataOwnerStatus () {
        require(dataOwnerStatus[msg.sender] == true);
        _;
    }

    modifier onlyDataOwner (bytes32 id) {
        require(dataOwner[msg.sender][id] == true);
        _;
    }

    modifier onlyBuyer (bytes32 id) {
        require(dataBuyer[msg.sender][id] == true);
        _;
    }

    // Structs:

    struct Dataset {
        bytes32 id;
        uint256 price;
    }

    struct Transaction {
        bytes32 id;
        address buyer;
        address owner;
        uint256 balance;
        bool purchased;
    }

    struct speedBump {
        uint256 time;
    }

    // STATE FUNCTIONS AND EVENTS.

    // EVENTS: PERMISSIONS.

    event AdminAdded (address AdminAddedAddress);
    event AdminRemoved (address AdminRemovedAddress);
    event DataOwnerStatusAdded (address DataOwnerStatusAddedAddress);
    event DataOwnerStatusRemoved (address DataOwnerStatusRemovedAddress);
    event DataOwnerStatusRequest (address DataOwnerStatusRequestAddress);
    event DataOwnerStatusRequestRemoved (address DataOwnerStatusRequestRemovedAddress);

    // EVENTS: MARKETPLACE.

    event DatasetRegistered (bytes32 DatasetId);
    event WithdrawalAllowed (address DataBuyer, bytes32 DatasetId);
    event WithdrawalOwner (address Owner);
    event PasswordSent (address DataOwner, address DataBuyer);
    event PasswordDeleted (address DataBuyer, bytes32 DatasetId);
    event PurchasedDataset (address DataBuyer, bytes32 DatasetId);
    event PriceUpdated (bytes32 DatasetId, uint256 oldPrice, uint256 newPrice);
    event BalanceWithdrawn (address DataOwner, bytes32 DatasetId, uint256 balance);
    event BalanceRecovered(address DataBuyer, bytes32 DatasetId, uint256 balance);
    event DatasetRemoved (address DataOwner, bytes32 DatasetId);
    event PublicKeyRegistered (address DataBuyer);

    // FUNCTIONS: PERMISSIONS.

    function addAdmin (address admin)
    onlyAdmin
    whenNotPaused
    public {
        require(administrators[admin] == false);
        // P24 (act 2026-11-18): a vendor cannot be granted admin.
        require(dataOwnerStatus[admin] == false);
        administrators[admin] = true;
        emit AdminAdded (admin);
    }

    function removeAdmin (address admin)
    onlyOwner
    whenNotPaused
    public {
        require(administrators[admin] == true);
        administrators[admin] = false;
        emit AdminRemoved (admin);
    }

    function addDataOwnerStatus (address owner)
    onlyAdmin
    whenNotPaused
    public {
        // P13 (act 2026-11-18): the grant is BY IDENTITY and requires
        // a pending prior request (end of resolution by index).
        require(pendingRequest[owner] == true);
        require(dataOwnerStatus[owner] == false);
        // P24: an admin can never become a vendor.
        require(administrators[owner] == false);
        dataOwnerStatus[owner] = true;
        pendingRequest[owner] = false;
        // Remove address from requests list (internal swap-delete: the
        // index is computed by the contract, never by the browser).
        _removePendingRequest(owner);
        emit DataOwnerStatusAdded (owner);
    }

    function removeDataOwnerStatus (address owner)
    onlyAdmin
    whenNotPaused
    public {
        require(dataOwnerStatus[owner] == true);
        require(datasetsByOwner[owner].length == 0);
        dataOwnerStatus[owner] = false;
        emit DataOwnerStatusRemoved (owner);
    }

    function requestDataOwnerStatus ()
    whenNotPaused
    public {
        // P24: an admin cannot request vendor status.
        require(administrators[msg.sender] == false);
        require(dataOwnerStatus[msg.sender] == false);
        // P13: no duplicates, no zombies: a single pending request.
        require(pendingRequest[msg.sender] == false);
        pendingRequest[msg.sender] = true;
        requestedDataOwnerStatus.push(msg.sender);
        emit DataOwnerStatusRequest(msg.sender);
    }

    function removeDataOwnerStatusRequest (address owner)
    onlyAdmin
    whenNotPaused
    public {
        // P13: rejection is also BY IDENTITY.
        require(pendingRequest[owner] == true);
        pendingRequest[owner] = false;
        _removePendingRequest(owner);
        emit DataOwnerStatusRequestRemoved(owner);
    }

    // Removes the single `owner` entry from the pending list
    // (swap-delete: moves the last one into the gap). The caller
    // guarantees the entry exists (pendingRequest == true).
    function _removePendingRequest (address owner)
    private {
        uint256 length = requestedDataOwnerStatus.length;
        for (uint256 i = 0; i < length; i++) {
            if (requestedDataOwnerStatus[i] == owner) {
                requestedDataOwnerStatus[i] = requestedDataOwnerStatus[length-1];
                requestedDataOwnerStatus.pop();
                return;
            }
        }
    }

    // FUNCTIONS: MARKETPLACE.

    function registerDataset (bytes32 id, uint256 price)
    onlyDataOwnerStatus
    whenNotPaused
    public {
        require(dataOwner[msg.sender][id] != true);
        address currentOwner = datasetOwner[id];
        require(currentOwner == address(0) || currentOwner == msg.sender);
        require(datasetActive[id] == false);

        if (currentOwner == address(0)) {
            datasetOwner[id] = msg.sender;
        }
        if (datasetKnownByOwner[msg.sender][id] == false) {
            datasetKnownByOwner[msg.sender][id] = true;
            datasetsByOwnerHistory[msg.sender].push(id);
        }

        datasetActive[id] = true;
        datasetsByOwner[msg.sender].push(id);
        registeredDatasetsId.push(id);
        dataOwner[msg.sender][id] = true;

        datasetById[id].id = id;
        datasetById[id].price = price;

        emit DatasetRegistered(id);
    }

    function passwordUpload (address buyer, bytes32 id, string memory IV, string memory key)
    onlyDataOwner(id)
    whenNotPaused
    public {
        require(passwordSentbyDataOwner[buyer][id] == false && rejected[buyer][id] == false );
        passwordSentbyDataOwner[buyer][id] = true;
        encryptedIV[buyer][id] = IV;
        encryptedKey[buyer][id] = key;
        withdrawalCustodyOwner[msg.sender][id][buyer].time = block.timestamp;
        emit PasswordSent (msg.sender, buyer);
    }

    function rejectPassword (bytes32 id)
    onlyBuyer(id)
    whenNotPaused
    public {
        require(passwordSentbyDataOwner[msg.sender][id] == true);
        passwordSentbyDataOwner[msg.sender][id] = false;
        rejected[msg.sender][id] = true;
        delete encryptedIV[msg.sender][id];
        delete encryptedKey[msg.sender][id];
        emit PasswordDeleted (msg.sender, id);
    }

    function allowWithdrawal (bytes32 id)
    onlyBuyer(id)
    whenNotPaused
    public {
        require(passwordSentbyDataOwner[msg.sender][id] == true);
        allowWithdrawalbyDataPurchaser[msg.sender][id] = true;
        emit WithdrawalAllowed (msg.sender, id);
    }

    function ownerWithdrawal()
    onlyOwner
    whenNotPaused
    public {
        payable(msg.sender).transfer(fees);
        fees = 0;
        emit WithdrawalOwner (msg.sender);
    }

    function purchaseDataset (bytes32 id, address owner)
    whenNotPaused
    payable
    public {
        require(datasetActive[id] == true);
        // A-04: the indicated owner must be the registered owner of the dataset.
        require(dataOwner[owner][id] == true);
        require(msg.value >= datasetById[id].price);
        require(transactionStatus[owner][id][msg.sender].purchased != true);

        uint256 total = datasetById[id].price;
        if(msg.value > total) {
            uint256 refund = msg.value - total;
            payable(msg.sender).transfer(refund);
        }

        // Transaction struct.
        transactionStatus[owner][id][msg.sender].id = id;
        transactionStatus[owner][id][msg.sender].balance += total;
        transactionStatus[owner][id][msg.sender].purchased = true;
        transactionStatus[owner][id][msg.sender].buyer = msg.sender;
        transactionStatus[owner][id][msg.sender].owner = owner;

        // Transaction locator.
        transactionsHistory[owner][id].push(msg.sender);
        transactionsHistoryBuyer[msg.sender][id] = owner;

        // Password status: false.
        passwordSentbyDataOwner[msg.sender][id] = false;

        // Buyer has made the transfer.
        datasetsByBuyer[msg.sender].push(id);
        dataBuyer[msg.sender][id] = true;

        // Withdrawal is not allowed yet.
        allowWithdrawalbyDataPurchaser[msg.sender][id] = false;

        // Withdrawal Custody.
        withdrawalCustodyBuyer[owner][id][msg.sender].time = block.timestamp;

        // Rejection status.
        rejected[msg.sender][id] = false;

        datasetOpenPurchases[id] += 1;

        emit PurchasedDataset (msg.sender, id);
    }

    function updateDatasetPrice (bytes32 id, uint256 newPrice)
    onlyDataOwner(id)
    whenNotPaused
    public {
        require(datasetActive[id] == true);
        uint256 oldPrice = datasetById[id].price;
        datasetById[id].price = newPrice;
        emit PriceUpdated(id, oldPrice, newPrice);
    }

    function withdrawTransactionBalance (address buyer, bytes32 id)
    onlyDataOwner(id)
    whenNotPaused
    public {
        require( ( (allowWithdrawalbyDataPurchaser[buyer][id] == true &&
                 transactionBalanceWithdraw[msg.sender][id][buyer] == false) ||
                 ( (block.timestamp >= withdrawalCustodyOwner[msg.sender][id][buyer].time + withdrawalWaitPeriod) &&
                 transactionBalanceWithdraw[msg.sender][id][buyer] == false) ) &&
                 rejected[buyer][id] == false );

        uint256 balances = transactionStatus[msg.sender][id][buyer].balance;
        if (balances > 0) {
            datasetOpenPurchases[id] -= 1;
        }
        uint256 rest = balances * 95 / 100;
        // A-10: la comisión absorbe el redondeo; vendedor + comisión = custodia, sin huérfanos.
        uint256 feeValue = balances - rest;
        fees += feeValue;
        transactionStatus[msg.sender][id][buyer].balance = 0;
        transactionBalanceWithdraw[msg.sender][id][buyer] = true;
        payable(msg.sender).transfer(rest);

        emit BalanceWithdrawn(msg.sender, id, balances);
    }

    function recoverTransactionBalance (address owner, bytes32 id)
    onlyBuyer(id)
    whenNotPaused
    public {
        require( (passwordSentbyDataOwner[msg.sender][id] == false) &&
                 (block.timestamp >= withdrawalCustodyBuyer[owner][id][msg.sender].time + withdrawalWaitPeriod) );

        // 1. MAKING THE RECOVERY TX:
        uint256 balances = transactionStatus[owner][id][msg.sender].balance;
        if (balances > 0) {
            datasetOpenPurchases[id] -= 1;
        }
        transactionStatus[owner][id][msg.sender].balance = 0;
        payable(msg.sender).transfer(balances);

        // 2. REVERTING THE PURCHASING DATASET STATE:

        // A. Delete entry from transactionsHistoryBuyer object:
        delete transactionsHistoryBuyer[msg.sender][id];

        // B. Change dataBuyer object state to FALSE:
        dataBuyer[msg.sender][id] = false;

        // C. Delete entry from transactionsHistory Array object:
        address[] memory transactionsHistoryList = transactionsHistory[owner][id];
        uint256 txCount = transactionsHistoryList.length;
        for(uint256 i=0; i < txCount; i++) {
            if(transactionsHistoryList[i] == msg.sender) {
                transactionsHistory[owner][id][i] = transactionsHistory[owner][id][txCount-1];
                transactionsHistory[owner][id].pop();
                break;
            }
        }

        // D. Delete entry from datasetsByBuyer Array object:
        bytes32[] memory datasetsByBuyerList = datasetsByBuyer[msg.sender];
        txCount = datasetsByBuyerList.length;
        for(uint256 i=0; i < txCount; i++) {
            if(datasetsByBuyerList[i] == id) {
                datasetsByBuyer[msg.sender][i] = datasetsByBuyer[msg.sender][txCount-1];
                datasetsByBuyer[msg.sender].pop();
                break;
            }
        }

        // E. Delete entry from transactionStatus object:
        delete transactionStatus[owner][id][msg.sender];

        emit BalanceRecovered(msg.sender, id, balances);
    }

    function removeDataset (bytes32 id)
    onlyDataOwner(id)
    whenNotPaused
    public {
        require(dataOwner[msg.sender][id] == true);
        require(datasetOpenPurchases[id] == 0);

        // A. Remove dataset from registeredDatasets Array:
        bytes32[] memory dsList = registeredDatasetsId;
        for(uint256 i=0; i < dsList.length; i++){
            if(dsList[i] == id) {
                registeredDatasetsId[i] = registeredDatasetsId[dsList.length-1];
                registeredDatasetsId.pop();
        }}

        // B. Remove dataset from datasetsByOwner Map-Array:
        dsList = datasetsByOwner[msg.sender];
        for(uint256 i=0; i < dsList.length; i++){
            if(dsList[i] == id) {
                datasetsByOwner[msg.sender][i] = datasetsByOwner[msg.sender][dsList.length-1];
                datasetsByOwner[msg.sender].pop();
        }
        }

        // C. Change the DataOwner Status for the selected id:
        datasetActive[id] = false;
        dataOwner[msg.sender][id] = false;

        // D. Remove Dataset info from datasetById STRUCT:
        delete datasetById[id];

        emit DatasetRemoved(msg.sender, id);
    }

    function registerPublicKey (address owner, bytes32 id, string memory publicKey)
    whenNotPaused
    public {
        require(transactionStatus[owner][id][msg.sender].purchased == true);
        require(publicKeyStatus[msg.sender] == false);
        publicKeys[msg.sender] = publicKey;
        publicKeyStatus[msg.sender] = true;

        emit PublicKeyRegistered(msg.sender);
    }

    // GETTERS FUNCTIONS.

    // FUNCTIONS: PERMISSIONS.

    function checkAdminStatus (address admin)
    view
    public
    returns (bool) {
        return administrators[admin];
    }

    function checkDataOwnerStatus (address owner)
    view
    public
    returns (bool) {
        return dataOwnerStatus[owner];
    }

    function checkMKOwnerStatus (address MKOwner)
    view
    public
    returns (bool) {
        return propietary[MKOwner];
    }

    function getDataOwnerRequestStatus (uint256 index)
    view
    public
    returns (address) {
        return requestedDataOwnerStatus[index];
    }

    function getDataOwnerRequestStatusLength ()
    view
    public
    returns (uint256) {
        return requestedDataOwnerStatus.length;
    }

    function getDataOwnerRequestStatusArray ()
    view
    public
    returns (address[] memory) {
        return requestedDataOwnerStatus;
    }

    // FUNCTIONS: MARKETPLACE.

    function getTotalDatasetsCount ()
    view
    public
    returns (uint256) {
        return registeredDatasetsId.length;
    }

    function getTotalDatasets ()
    view
    public
    returns (bytes32[] memory) {
        return registeredDatasetsId;
    }

    function isDatasetOwner (address owner, bytes32 id)
    view
    public
    returns (bool) {
        return dataOwner[owner][id];
    }

    function getDatasetOwner (bytes32 id)
    view
    public
    returns (address) {
        return datasetOwner[id];
    }

    function isDatasetActive (bytes32 id)
    view
    public
    returns (bool) {
        return datasetActive[id];
    }

    function getDatasetOpenPurchases (bytes32 id)
    view
    public
    returns (uint256) {
        return datasetOpenPurchases[id];
    }

    function getOwnerDatasetsHistory (address owner)
    view
    public
    returns (bytes32[] memory) {
        return datasetsByOwnerHistory[owner];
    }

    function getOwnerDatasetsHistoryCount (address owner)
    view
    public
    returns (uint256) {
        return datasetsByOwnerHistory[owner].length;
    }

    function getOwnerDatasetsList (address owner)
    view
    public
    returns (bytes32[] memory) {
        return datasetsByOwner[owner];
    }

    function getOwnerDatasetsCount (address owner)
    view
    public
    returns (uint256) {
        return datasetsByOwner[owner].length;
    }

    function getBuyerDatasetsList (address buyer)
    view
    public
    returns (bytes32[] memory) {
        return datasetsByBuyer[buyer];
    }

    function getBuyerDatasetsCount (address buyer)
    view
    public
    returns (uint256) {
        return datasetsByBuyer[buyer].length;
    }

    function getPasswordUploadStatus (address buyer, bytes32 id)
    view
    public
    returns (bool) {
        return passwordSentbyDataOwner[buyer][id];
    }

    function getEncryptedIV (address buyer, bytes32 id)
    view
    public
    returns (string memory) {
        return encryptedIV[buyer][id];
    }

    function getEncryptedKey (address buyer, bytes32 id)
    view
    public
    returns (string memory) {
        return encryptedKey[buyer][id];
    }

    function getWithdrawalStatus (address buyer, bytes32 id)
    view
    public
    returns (bool) {
        return allowWithdrawalbyDataPurchaser[buyer][id];
    }

    function getTransactionWithdrawStatus (bytes32 id, address buyer, address owner)
    view
    public
    returns (bool) {
        return transactionBalanceWithdraw[owner][id][buyer];
    }

    function getWithdrawalPeriod ()
    view
    public
    returns (uint256) {
        return withdrawalWaitPeriod;
    }

    function getTime ()
    view
    public
    returns (uint256) {
        return block.timestamp;
    }

    function getWithdrawalCheckpointStartOwner (bytes32 id, address buyer, address owner)
    view
    public
    returns (uint256) {
        return withdrawalCustodyOwner[owner][id][buyer].time;
    }

    function getWithdrawalCheckpointStartBuyer (bytes32 id, address buyer, address owner)
    view
    public
    returns (uint256) {
        return withdrawalCustodyBuyer[owner][id][buyer].time;
    }


    function getTransactionBalance (bytes32 id, address buyer, address owner)
    view
    public
    returns (uint256) {
        return transactionStatus[owner][id][buyer].balance;
    }

    function getTransactionPurchaseStatus (bytes32 id, address buyer, address owner)
    view
    public
    returns (bool) {
        return transactionStatus[owner][id][buyer].purchased;
    }

    function isDataBuyer (address buyer, bytes32 id)
    view
    public
    returns (bool) {
        return dataBuyer[buyer][id];
    }

    function getOwnerTransactionsHistory (bytes32 id, address owner)
    view
    public
    returns (address[] memory) {
        return transactionsHistory[owner][id];
    }

    function getBuyerTransactionsHistory (bytes32 id, address buyer)
    view
    public
    returns (address) {
        return transactionsHistoryBuyer[buyer][id];
    }

    function getDatasetPrice (bytes32 id)
    view
    public
    returns (uint256) {
        return datasetById[id].price;
    }

    function getDatasetInfo (bytes32 id)
    view
    public
    returns (uint256, bytes32) {
        return (datasetById[id].price,
                datasetById[id].id);
    }

    function getBalance()
    view
    public
    returns (uint256) {
        return address(this).balance;
    }

    // A-44: getter público del acumulador de comisiones (fees).
    function getFees()
    view
    public
    returns (uint256) {
        return fees;
    }

    function getBalanceAccount(address acc)
    view
    public
    returns (uint256) {
        return address(acc).balance;
    }

    function getPublicKey (address buyer)
    view
    public
    returns (string memory) {
        return publicKeys[buyer];
    }

    // FUNCTIONS: EMERGENCY (RN-50/RN-51).

    function pause() public onlyOwner whenNotPaused {
        _pause();
    }

    function unpause() public onlyOwner whenPaused {
        _unpause();
    }

}
