# Whitepaper fundacional — CypherDream v3

> **Procedencia**: transcripción íntegra (texto) del PDF
> `.opencode/resources/CypherDream_v3.pdf`, documento FUNDACIONAL del
> proyecto (~2019; el titular del repositorio lo sitúa como el vigente
> cuando se desarrolló el sistema, hace unos 8 años; nada se ha vuelto a
> desarrollar desde entonces — testimonio del titular, 2026-12-01).
> Transcripción verbatim, sin alterar el contenido ni la autoría (es copia
> fiel de un artefacto existente, no autoría nueva). Las DOS FIGURAS del
> anexo (Figure 1: Data marketplace module overview; Figure 2: Scientific
> services module overview) no se pueden transcribir a texto: solo se cita
> su título. Documento complementario: `estado-y-limitaciones.md`
> (transcripción de `CurrentState_and_Limitations_v3.pdf`).
> **Estado**: histórico. NO es la visión vigente; las divergencias con el
> sistema real están registradas en A-49
> (`registro-de-anomalias.md`).

---

CypherDream: A biological data marketplace and a scientific services platform

Alejandro Canosa Valls

alexcanosa86@gmail.com

**Abstract.** CypherDream is an open biological data marketplace and a scientific services platform that leverages the blockchain technology. The data marketplace allows to share biological datasets anonymously in exchange of Ether (ETH) or any other created ERC20 token. The scientific services module allows users to obtain data either from the analysis of their biological samples and/or the subsequent analysis of their datasets, in a system designed to ensure data de-identification*. Users datasets are encrypted in the client-side and stored into IPFS (InterPlanetary File System) in a decentralized fashion. Both modules are complementaries making possible the creation of a global, decentralized and cryptographically secured personal repository of biological data, paving the path towards personalized medicine.

## 1. Introduction

Ten years ago, the born of Bitcoin fundamentally changed the world, enabling a solution for transferring value anonymously in a peer-to-peer network without the supervision of any central authority and avoiding the doublespending problem [1]. The Blockchain technology arised from Bitcoin, represents a global censorship-resistant public ledger where transactions are inmutable and user identity remains anonymous, and it has been a source of inspiration for further developments. One example is the Ethereum project, developed in order to expand Bitcoin functionalities, proposing a Turing-complete programming language that operates on top of the blockchain in the form of Smart Contracts [2], which are pieces of code that follow arbitrary rules allowing the management of digital assets in complex applications. The introduction of Smart Contracts led to a wide range of new possibilities in the digital world as the creation of new currencies, smart properties and decentralized autonomous organizations (DAO). Recently, several companies have been built around the Ethereum blockchain, in order to establish their own economic policy through the minting of tokens under the ERC-20 standard [3]. The development of the ERC20 standard has promoted the launch of public token sales, more popularly known as Initial Coin Offerings (ICO), as a medium to get funding for the project development [4]. One of the applications that arises from the combination of blockchains and smart contracts are the data marketplaces, where user anonymity, transactions inmutability and transparency, and general rules for the resolution of conflicts are pivotal. Some companies are building data marketplaces making use of distributed ledger technologies and ranging different disciplines as Internet of Things [5], Artificial Intelligence [6] and Genomics [7] among others. Data marketplaces are fueled with user data, and therefore, searching new ways for enhancing user data generation while ensuring data deidentification* is crucial [8]. Besides, it has recently emerged the problem of trust in regard with the storage of user information in data silos owned by big companies. This mistrust has increased after several scandals showing companies bad practices in user data management [9]. Some alternatives in data storage have appeared in the last years, as for example the InterPlanetary File System (IPFS) [10] which is a peer-to-peer decentralized contentaddressable storage network, offering high-throughput, low latency, tampering and censorship resistance, and therefore, a suitable option in blockchain based applications.

CypherDream is a platform that aims to solve all the problems mentioned above, creating an open ecosystem that integrates an anonymous data marketplace and a scientific services module that ensures user data de-identification*. In one hand, users datasets are encrypted in the client-side and stored into IPFS in a decentralized manner. Decryption keys are also encrypted in the client-side and stored in the smart contract that operates in the platform, and their access is under control of data owners. The user control over their datasets decryption keys when combined with the IPFS data storage, results in the minimization of the problem of trust. On the other hand, CypherDream stores some user's personal information for the sample collection stage after a scientific service is ordered. Once the sample is collected, CypherDream will deliver it to the proper service provider who will generate and upload datasets and decryption keys on behalf of the user. In that way, personal identity and datasets are always separated, and data de-identification is assured*.

CypherDream aims to become a catalyst for personalized medicine enhancing biological data generation by opening the access of scientific services to the general public and providing a way to get economic reward from selling data anonymously, through the use of the data marketplace.

\* : This assumptions will depend on the final selected vision of the company, and it would presumably require its own shipping service in order to ensure consumer confidentiallity.

## 2. Technology stack.

The user interface is an static responsive SPA (Single Page Application) built on React framework [11] and HTML5/CSS3/Bootstrap. The user datasets are stored into IPFS and their related metadata is stored in the metadataDB, which belongs to CypherDream. The webpage interacts with the Ethereum blockchain through the Web3js API [12]. The Web3 object and Ethereum provider is injected in the webpage through Metamask [13], a browser extension that provides a Hierarchical Deterministic Ethereum wallet, from which is possible the creation of multiple accounts. Each account follows the public-key cryptography scheme ECDSA [14] in order to sign and validate transactions, allowing the exchange of ETH or ERC-20 tokens, and changing the state in the platform smart contract. The smart contract is written in Solidity [15]. The smart contract has several functions as the role based access control of user datasets, decryption keys, webpage views, transactions history, and the resolution of conflicts among users applying arbitrary rules.

## 3. Platform modules.

### 3.1. Data marketplace module (Annex Figure 1):

This module enable data owners (from now on owners) to upload their datasets and sell it to anyone (buyers) through the webpage. The data is encrypted in the browser following a progressive AES256 symmetric scheme [16] implemented in WASM [17] and uploaded into IPFS producing as a result a unique identifier (hash) which is stored in the smart contract. After the dataset encryption, the owner must write down the dataset decryption keys displayed in the webpage (only once) in order to send it to buyers once a purchase is made. The owner also has to fill a metadata form before the IPFS dataset uploading. Once submitted, the metadata is stored in the metadataDB, allowing the potential buyers to search datasets for features. When a buyer find a dataset with the desired features, the metadataDB returns the IPFS hash of the dataset and it is shown on the webpage. If the buyer purchases the dataset, the transferred tokens are stored in the smart contract that acts as a custody, and the transaction information and the buyer's public key are stored in the smart contract as well. The owner will have to submit the dataset decryption keys which will be encrypted with the public key of the buyer, following the ECIES asymmetric encryption scheme [18], and then, the encrypted dataset decryption keys are stored in the smart contract. Once submitted, the buyer will be able to download and decrypt the dataset in two steps. Firstly, decrypting the encrypted dataset decryption keys provided by the smart contract using his private key. Secondly, decrypting the encrypted dataset using the dataset decryption keys generated in the first step. Finally, if the dataset decryption succeeds the buyer will have to allow the owner for the withdraw of the tokens in custody. If the dataset decryption failed the buyer will have to reject the decryption keys sent by the owner. If any of the parts does not comply with the smart contract rules (decryption keys and/or withdraw conflicts), tokens in custody are given automatically to the corresponding good actor.

### 3.2. Scientific services module (Annex Figure 2): See CurrentState_and_Limitations.pdf → Limitations – 9. Vision

This module allows users to purchase scientific services through the platform. When a service is purchased by a service buyer (from now on customers), the customer and the service provider (from now on providers) Ethereum accounts addresses, and also the nature of sample that needs to be collected are stored in the smart contract (denoted as TX info in Figure 2). Then, CypherDream will have access* to this data and it will give the customer an specific date and location for the sample collection (i.e: blood, urine, tissue…). Once the sample is collected, the company will deliver it to the provider for the sample analysis stage. The provider will encrypt and upload the data derived from the analysis into IPFS on behalf of the customer, in a similar way described in 3.1. In this case, the dataset decryption keys will be encrypted with the customer public key. The customer will be able to decrypt the keys with his private key. In the case that the sample collection is not necessary (i.e. bioinformatics analysis over existing datasets), the customer will share with the necessary datasets and decryption keys for the analysis. After the provider analysis, resulting datasets and decryption keys are treated as described above.

\* CypherDream will ask for personal information (address, city...) of customers and providers related to an Ethereum account address (derived from the hash of the account's public key) in advance. Once a transaction is made, the smart contract state will change, allowing CypherDream the access to the transaction information.

## 4. Key concepts.

**a) Decentralization:**
CypherDream never stores user datasets or decryption keys. Initially it could be needed the use of a data center (See CurrentState_and_Limitations.pdf → Limitations – 5. IPFS as a storage system) but the company won't have access to the decryption keys (client-side browser encryption) except when the conflicts are not resolvable by the smart contract (See CurrentState_and_Limitations.pdf → Limitations – 6. Reputation systems). The system is design to become a completely decentralized system, where each user act as an IPFS node, and therefore, adding disk space to the network.

**b) Secure client-side browser encryption:**
Each user will be able to encrypt their datasets through the webpage in the client side. The generated decryption keys will be only accessible by the data owner.

**c) Handling of huge datasets:**
Efficient browser encryption/decryption coupled to IPFS upload/download through streaming functions and enabling huge datasets sharing. (See CurrentState_and_Limitations.pdf → Testing)

**d) Cross-platform:**
The webpage is functional in different modern web browsers (Google Chrome, Firefox) and multiple devices (PC, mobile, tablets…) (See CurrentState_and_Limitations.pdf → Limitations – 3. Incompatibilities)

**e) "Uberization" of scientific services:**
A global platform where scientific services providers will favour competition and therefore lowering costs for the customers. The coupled marketplace will allow the customers sell their data in exchange of tokens and also creating the incentive for purchasing more services. (See CurrentState_and_Limitations.pdf → Limitations – 9. Vision).

## Annex:

- Figure 1: Data marketplace module overview *(figura no transcribible a texto)*
- Figure 2: Scientific services module overview *(figura no transcribible a texto)*

## References:

- [1] S. Nakamoto, "Bitcoin: A Peer-to-Peer Electronic Cash System", https://bitcoin.org/bitcoin.pdf , 2009.
- [2] V. Buterin, "Ethereum White Paper", http://blockchainlab.com/pdf/Ethereum_white_papera_next_generation_smart_contract_and_decentralized_application_platform-vitalik-buterin.pdf, 2014.
- [3] https://en.wikipedia.org/wiki/ERC-20.
- [4] https://www.coindesk.com/information/what-is-an-ico.
- [5] https://www.iota.org/
- [6] https://singularitynet.io/
- [7] https://encrypgen.com/
- [8] Dankar et al., "The development of large-scale de-identified biomedical databases in the age of genomics— principles and challenges", Human Genomics 2018, doi: https://doi.org/10.1186/s40246-018-0147-5
- [9] https://www.vox.com/policy-and-politics/2018/3/21/17141428/cambridge-analytica-trump-russia-mueller
- [10] J. Benet, "IPFS - Content Addressed, Versioned, P2P File System", ArXiv 2014, 1407.3561.
- [11] https://reactjs.org/
- [12] https://web3js.readthedocs.io/en/1.0/
- [13] https://metamask.io/
- [14] https://hackernoon.com/a-closer-look-at-ethereum-signatures-5784c14abecc
- [15] https://solidity.readthedocs.io/en/v0.5.3/
- [16] https://en.wikipedia.org/wiki/Advanced_Encryption_Standard.
- [17] https://webassembly.org/
- [18] https://en.wikipedia.org/wiki/Integrated_Encryption_Scheme
