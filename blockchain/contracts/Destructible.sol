// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";

/*
 * Portado de installed_contracts/zeppelin/contracts/lifecycle/Destructible.sol
 * (Solidity 0.4) a Solidity 0.8 con OpenZeppelin 5.
 *
 * IMPORTANTE (Fase 0): el comportamiento del «freezer de capacidad»
 * (A-34) está CONGELADO por el árbitro c07-emergencia.test.js
 * (RN-51/A-34: «HOY existe y se congela»). Su retiro solo puede hacerse
 * con una decisión de negocio registrada; no se retira en este portado.
 *
 * selfdestruct está marcado como deprecado por el compilador 0.8.24 y,
 * desde Cancún (EIP-6780), solo destruye el código si ocurre en la misma
 * transacción de creación. En la EVM del árbitro (ethereumjs-vm 2.4.0)
 * conserva la semántica histórica. La diferencia se documenta en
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
