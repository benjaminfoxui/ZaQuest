# ZaQuest

ZaQuest is an encrypted, on-chain questionnaire for blockchain knowledge checks. Participants submit answers that are
encrypted in the browser using Zama FHE and tallied on-chain without revealing individual choices. Results are disclosed
per question only when explicitly requested, preserving privacy while keeping the process verifiable.

## Overview
- Scope: 5 fixed questions, each with 2-4 options, focused on blockchain fundamentals.
- Privacy: all answers and counts are encrypted end-to-end; only requested questions become publicly decryptable.
- Integrity: counts are computed on-chain with FHE, preventing tampering or off-chain manipulation.
- UX: a simple two-tab interface (Submit / Results) built for Sepolia.

## Problem This Solves
Traditional surveys leak user choices or require a trusted server to tally results. ZaQuest replaces that trust with
cryptographic guarantees:
- Individual answers stay private while still contributing to aggregate counts.
- Anyone can request results for a specific question without accessing raw answers.
- The on-chain state is the single source of truth for tallies.

## Key Advantages
- End-to-end privacy: answers are encrypted client-side and never appear in plaintext on-chain.
- Verifiable aggregation: encrypted counters live in the smart contract and are updated homomorphically.
- Selective disclosure: results are published per question, not globally.
- Minimal trust assumptions: no admin key, no centralized tally server, no off-chain storage.
- Clear separation of concerns: contract handles privacy and tallying; frontend handles UX and encryption.

## Tech Stack
- Smart contracts: Solidity + Hardhat + hardhat-deploy
- FHE: Zama FHEVM libraries and relayer SDK
- Frontend: React + Vite + RainbowKit + wagmi + viem + ethers
- Language: TypeScript across client and tooling

## Repository Layout
- `contracts/` smart contracts
- `deploy/` deployment scripts (hardhat-deploy)
- `tasks/` custom Hardhat tasks
- `test/` unit and Sepolia integration tests
- `deployments/` deployed contract artifacts and ABI (per network)
- `app/` React frontend (no env vars, no local storage)

## Smart Contract Design
The core contract is `ZaQuest.sol` in `contracts/ZaQuest.sol`. It implements:
- `QUESTION_COUNT = 5` and `MAX_OPTIONS = 4`
- A fixed option count per question:
  - Q0: 4 options
  - Q1: 3 options
  - Q2: 2 options
  - Q3: 4 options
  - Q4: 3 options
- Encrypted counters: `euint32[MAX_OPTIONS][QUESTION_COUNT]` for per-option counts
- One submission per address: `hasSubmitted(address)` gate

### Key Functions
- `submitAnswers(q0..q4, inputProof)`
  - Accepts encrypted inputs, increments encrypted counters, and locks the sender.
- `getEncryptedCounts(questionId)`
  - Returns encrypted handles for all options of a question.
- `makeQuestionResultsPublic(questionId)`
  - Marks that question as publicly decryptable via Zama relayer.
- `isQuestionPublic(questionId)`
  - Indicates whether a question can be publicly decrypted.
- `optionCount(questionId)`
  - Returns the number of options for the question.

## Privacy and Data Flow
1. User selects answers in the UI.
2. Browser encrypts each answer with Zama FHE.
3. Encrypted answers are sent to `submitAnswers`.
4. Contract updates encrypted counters homomorphically.
5. Anyone may call `makeQuestionResultsPublic(questionId)`.
6. The Zama relayer publicly decrypts only those counters.
7. UI shows decrypted counts for the selected question.

## Frontend Behavior
- Two tabs: Submit (encrypted answers) and Results (per-question decryption).
- Sepolia-only network: the UI expects Sepolia and does not use localhost.
- Reads with viem, writes with ethers.
- No local storage and no frontend environment variables.
- Contract configuration is static in `app/src/config/contracts.ts`.

## Setup
Requirements:
- Node.js >= 20
- npm >= 7

Install dependencies:
```bash
npm install
```
```bash
cd app && npm install
```

## Compile and Test (Local FHEVM Mock)
```bash
npm run compile
npm run test
```

## Local Chain (Contracts Only)
The local chain is for contract testing and task execution. The frontend is Sepolia-only.
```bash
npm run chain
npm run deploy:localhost
```

## Deploy to Sepolia
Create `.env` in the repository root with:
- `PRIVATE_KEY` (no mnemonic)
- `INFURA_API_KEY`

Then deploy:
```bash
npm run deploy:sepolia
```

Optional verify:
```bash
npm run verify:sepolia -- <CONTRACT_ADDRESS>
```

## Frontend Configuration (Required)
The frontend must use the deployed ABI and address:
1. Copy the ABI from `deployments/sepolia/ZaQuest.json`.
2. Paste it into `app/src/config/contracts.ts` as `CONTRACT_ABI`.
3. Set `CONTRACT_ADDRESS` to the deployed address.

This project avoids frontend environment variables by design.

## Run the Frontend
```bash
cd app && npm run dev
```

## Hardhat Tasks
- Print deployed address:
  ```bash
  npx hardhat task:zaquest:address --network sepolia
  ```
- Submit encrypted answers:
  ```bash
  npx hardhat task:zaquest:submit --network sepolia --q0 0 --q1 1 --q2 0 --q3 2 --q4 1
  ```
- Make a question public:
  ```bash
  npx hardhat task:zaquest:make-public --network sepolia --question 0
  ```
- Public decrypt counts (Sepolia only):
  ```bash
  npx hardhat task:zaquest:public-decrypt --network sepolia --question 0
  ```

## Testing on Sepolia
```bash
npm run test:sepolia
```
Note: Sepolia tests assume the contract is already deployed.

## Limitations
- Question set and option counts are fixed in the contract.
- One submission per address; no edit or revoke flow.
- Results are disclosed per question only after an explicit request.
- No admin controls; any address can request public results.
- UI targets Sepolia only.

## Future Roadmap
- Multiple questionnaires with dynamic question sets.
- Role-based publication policies (optional governance).
- Batch submissions and batched decryption requests.
- Result provenance metadata and analytics views.
- Improved UX for retry states and long confirmations.

## License
BSD-3-Clause-Clear. See `LICENSE`.
