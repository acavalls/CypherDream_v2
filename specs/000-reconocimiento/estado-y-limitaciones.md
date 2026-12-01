# Estado actual y limitaciones — documento fundacional complementario

> **Procedencia**: transcripción íntegra (texto) del PDF
> `.opencode/resources/CurrentState_and_Limitations_v3.pdf`, documento
> FUNDACIONAL complementario del whitepaper (`whitepaper.md`), al que el
> whitepaper remite seis veces (limitaciones 3, 5, 6, 9 y Testing).
> Mismo origen y época (~2019). Transcripción verbatim.
> **Estado**: histórico. Es testimonio del fundador de la época; NO
> refleja el sistema actual (el reconocimiento completo está en
> `mapa-sistema.md` y las 10 specs de `specs/`). Las divergencias y
> confirmaciones frente al sistema congelado están cruzadas en A-49
> (`registro-de-anomalias.md`). Los tiempos de testing son datos
> históricos de hardware de ~2010 (Core 2 Duo, 4 GB RAM).

---

## Current state of the platform:

### 5.1. Data Marketplace module:

The functional aspects of the webpage and the smart contracts have been implemented. The metadataDB and IPFS have been integrated into the system. The logic behind the transactions, encryption/decryption and storage has been tested and it works as expected. The UI has been implemented as well and the UX is adequate.

### 5.2. Scientific Services module:

There is no development on this part yet. The technology around this module is the same than the data marketplace and its implementation should not be a problem. At least on the development side. Another thing is the adoption in the real world.

## Testing:

- Client-side browser encryption/decryption and data upload/download using IPFS:
  - File size (fasta): 33 GB
  - Hardware: Intel Core 2 Duo E8500 @ 3'16 Ghz x 2 – 4 GB RAM.
  - Browser: Google chrome.
  - Time consumed (Encryption and upload): 6 hs.
  - Time consumed (Decryption and download): 3 hs 30 min.
  - File size (fasta): 16 GB
  - Hardware: Intel Core 2 Duo E8500 @ 3'16 Ghz x 2 – 4 GB RAM.
  - Browser: Google chrome.
  - Time consumed (Encryption and upload): 2 hs 44 min.
  - Time consumed (Decryption and download): 1 hs 30 min.

## Limitations:

**1. MetadataDB:**
Currently, the DB is built on Firebase and it is just a JSON container.
Alternatives:
A) SQL? NoSQL?

**2. Web UI/UX:**
Functionality:
There are some issues concerning the components rendering (React) when the page is reloaded from nested components.

**3. Incompatibilities:**
The webpage is responsive but there are some issues regarding the compatibility of certain components.
Metamask: The plugin is only compatible with android devices in Firefox.
StreamSaver: This module enable the direct download of streams into the filesystem from the browser. Only compatible with Google Chrome.
As a result, the connection with the Ethereum blockchain or the file download into the filesystem in Android devices is compromised.
As far as I know, Metamask integration with Google Chrome is on its way.

**4. Forms data:**
At the time a user register a dataset some metadata about it should be submitted to the metadataDB. Currently, I have only implemented two forms: Genomics and DICOM (and they probably don't have much sense).
The ideal would be having one tailor-made form for each class of data.

**5. IPFS as a storage system:**
IPFS ensures data inmutability and redundancy but persistence is not warranted. This make necessary the usage of data centers initially until the network grows. Even in that scenario, and even if the network grows exponentially, the data persistence won't be warranted, but it would make less probable to lose your data. If the idea of a data center reminds to the classic centralized vision of data management, it could be possible the future integration with incentivized storage systems as Filecoin (November 2019 – Mainnet release) or Storj. They act as the decentralized version of Dropbox, and the persistence would be almost assured (there is no perfect system).

**6. Reputation systems:**
The conflicts between users are mediated by the smart contract governing the platform. Nevertheless, the smart contract reach is limited against some situations. In order to reduce user's misbehavior is necessary the implementation of reputation systems and some brand new functionalities in the smart contract in order to ban bad actors, as well as some mechanism to check the validity of a dataset (this task will be done in CypherDream servers).

**7. Duplicates:**
The encryption step needs to generate randomness in parameters for keys generation. This makes that the same dataset, encrypted with the same algorithm, in a different time, finally have a different IPFS hash. This make possible the aparition of duplicates of the same dataset in the platform. In order to avoid duplicates, it would be possible restrict the data uploading, so that only service providers could upload data. Then, even if the user sell his data, the buyer won't be able to upload the same dataset.

**8. Tracking the state of uploads/downloads:**
In order to avoid start from the beginning when an upload or download is interrupted , it will be considered the use of Redux.

**9. Vision:**
The core idea of the scientific services module is the creation of an open competitive market of service providers (DNA sequencing, proteomics, metabolomics, kits….) in order to reduce the cost of the scientific services and integrate it with the data marketplace. Another option could be the usage of the platform in the creation of an integrated network between hospitals and patients and discard the renting of scientific services. Or perhaps, it could be possible the combination of both ideas. Finally, the platform could be used to create a network open to scientific laboratories for storing and sharing (or selling) biological datasets. The question remains open and the final decision will be dependant on multiple factors (regulations, technical pitfalls, collaborations, biology market trend, funding, crypto adoption…).

## Further developments

1. Overcome the current limitations.
2. Implementation of the scientific services module.
3. Creation of the platform utility token under the ERC-20 standard.
4. Testnet launch.
   4.1. Create bounty campaigns in order to detect system flaws.
   4.2. Promote the adoption with the integration of the tools in different laboratories.
   Note: The created utility token will be used to incentivize the collaboration.
5. Consider the integration with incentivized storage systems.
6. Register the company.
7. Launch a public token sale or ICO.
