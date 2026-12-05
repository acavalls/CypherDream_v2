// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";

/*
 * Port of installed_contracts/zeppelin/contracts/lifecycle/Destructible.sol
 * (Solidity 0.4) to Solidity 0.8 with OpenZeppelin 5.
 *
 * IMPORTANT (Phase 0): the behavior of the "capacity freezer" (A-34) is
 * FROZEN by the referee c07-emergencia.test.js (RN-51/A-34: "it exists
 * TODAY and is frozen"). Its removal can only be done with a registered
 * business decision; it is not removed in this port.
 *
 * selfdestruct is marked as deprecated by the 0.8.24 compiler and, since
 * Cancun (EIP-6780), it only destroys the code if it happens in the same
 * transaction that created it. In the referee EVM (ethereumjs-vm 2.4.0)
 * it keeps the historical semantics. The difference is documented in
 * blockchain/test/portado/CHECKLIST-PORTADO.md.
 */
contract Destructible is Ownable {
    constructor(address initialOwner) Ownable(initialOwner) {}

    function destroy() public onlyOwner {
        selfdestruct(payable(owner()));
    }

    function destroyAndSend(address _recipient) public onlyOwner {
        selfdestruct(payable(_recipient));
    }
}
