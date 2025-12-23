import { useEffect, useMemo, useState } from 'react';
import { useAccount, useChainId } from 'wagmi';
import { Contract } from 'ethers';
import { sepolia } from 'wagmi/chains';
import { useEthersSigner } from '../hooks/useEthersSigner';
import { CONTRACT_ADDRESS, CONTRACT_ABI, IS_CONTRACT_CONFIGURED } from '../config/contracts';
import { useZamaInstance } from '../hooks/useZamaInstance';
import { publicClient } from '../lib/publicClient';
import type { Address, Abi } from 'viem';
import '../styles/Questionnaire.css';

type Question = {
  id: number;
  title: string;
  options: string[];
};

const QUESTIONS: Question[] = [
  {
    id: 0,
    title: 'What is a key property of a blockchain ledger?',
    options: [
      'Immutability via cryptographic linking',
      'Centralized control by a single server',
      'Private read/write access by default',
      'No consensus required',
    ],
  },
  {
    id: 1,
    title: 'What does a smart contract do on an EVM chain?',
    options: ['Executes deterministic code on-chain', 'Encrypts all data automatically', 'Replaces the internet'],
  },
  {
    id: 2,
    title: 'Which component signs transactions in a wallet?',
    options: ['Public key', 'Private key'],
  },
  {
    id: 3,
    title: 'What is a common purpose of a token standard like ERC-20?',
    options: [
      'Defines a uniform interface for fungible tokens',
      'Guarantees token price stability',
      'Prevents all hacks',
      'Eliminates gas fees',
    ],
  },
  {
    id: 4,
    title: "What does 'gas' primarily measure on Ethereum?",
    options: ['Computation and storage cost', 'Transaction privacy level', 'Number of validators required'],
  },
];

export function Questionnaire() {
  const { address } = useAccount();
  const chainId = useChainId();
  const { instance, isLoading: zamaLoading, error: zamaError } = useZamaInstance();
  const signerPromise = useEthersSigner();

  const [answers, setAnswers] = useState<(number | null)[]>(() => QUESTIONS.map(() => null));
  const [hasSubmitted, setHasSubmitted] = useState<boolean | null>(null);

  const [isEncrypting, setIsEncrypting] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  const canSubmit = useMemo(() => {
    if (!address) return false;
    if (chainId !== sepolia.id) return false;
    if (!IS_CONTRACT_CONFIGURED) return false;
    if (!instance || zamaLoading) return false;
    if (!signerPromise) return false;
    if (hasSubmitted) return false;
    return answers.every((a) => typeof a === 'number');
  }, [address, answers, chainId, hasSubmitted, instance, signerPromise, zamaLoading]);

  useEffect(() => {
    let cancelled = false;
    async function loadSubmissionStatus() {
      if (!address) {
        setHasSubmitted(null);
        return;
      }
      if (!IS_CONTRACT_CONFIGURED) {
        setHasSubmitted(null);
        return;
      }
      try {
        const submitted = await publicClient.readContract({
          address: CONTRACT_ADDRESS as Address,
          abi: CONTRACT_ABI as unknown as Abi,
          functionName: 'hasSubmitted',
          args: [address],
        });
        if (!cancelled) setHasSubmitted(Boolean(submitted));
      } catch (err) {
        console.error('Failed to read submission status:', err);
        if (!cancelled) setHasSubmitted(null);
      }
    }
    loadSubmissionStatus();
    return () => {
      cancelled = true;
    };
  }, [address, txHash]);

  async function submitAnswers() {
    if (!IS_CONTRACT_CONFIGURED) {
      setSubmitError('Contract address is not configured. Deploy to Sepolia and update CONTRACT_ADDRESS.');
      return;
    }
    if (!address) return;
    if (!instance) return;
    if (!signerPromise) return;
    setSubmitError(null);
    setTxHash(null);

    const selectedAnswers = answers.map((a) => (typeof a === 'number' ? a : null));
    if (selectedAnswers.some((a) => a === null)) {
      setSubmitError('Please answer all questions before submitting.');
      return;
    }

    setIsEncrypting(true);
    try {
      const input = instance.createEncryptedInput(CONTRACT_ADDRESS, address);
      for (const answer of selectedAnswers as number[]) {
        input.add8(answer);
      }
      const encryptedInput = await input.encrypt();
      setIsEncrypting(false);

      const signer = await signerPromise;
      if (!signer) {
        setSubmitError('Signer not available.');
        return;
      }

      const contract = new Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
      setIsConfirming(true);
      const tx = await contract.submitAnswers(
        encryptedInput.handles[0],
        encryptedInput.handles[1],
        encryptedInput.handles[2],
        encryptedInput.handles[3],
        encryptedInput.handles[4],
        encryptedInput.inputProof,
      );
      setTxHash(tx.hash);
      await tx.wait();
    } catch (err) {
      console.error('Failed to submit answers:', err);
      setSubmitError(err instanceof Error ? err.message : 'Transaction failed');
    } finally {
      setIsEncrypting(false);
      setIsConfirming(false);
    }
  }

  if (!address) {
    return (
      <div className="panel">
        <h2 className="panel-title">Questionnaire</h2>
        <p className="panel-subtitle">Connect your wallet to submit encrypted answers.</p>
      </div>
    );
  }

  if (chainId !== sepolia.id) {
    return (
      <div className="panel">
        <h2 className="panel-title">Wrong network</h2>
        <p className="panel-subtitle">Switch your wallet to Sepolia to continue.</p>
      </div>
    );
  }

  return (
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Questionnaire</h2>
            <p className="panel-subtitle">
              Your selections are encrypted with Zama FHE before being submitted on-chain.
            </p>
          </div>
        <div className="status-chip">
          <span className="status-label">Status</span>
          <span className={`status-value ${hasSubmitted ? 'status-done' : 'status-ready'}`}>
            {hasSubmitted === null ? 'Checking...' : hasSubmitted ? 'Submitted' : 'Not submitted'}
          </span>
        </div>
      </div>

      {!IS_CONTRACT_CONFIGURED ? (
        <div className="alert alert-warning">
          Contract is not configured. Deploy to Sepolia and set `CONTRACT_ADDRESS` in `app/src/config/contracts.ts`.
        </div>
      ) : null}

      {zamaError ? <div className="alert alert-error">{zamaError}</div> : null}
      {submitError ? <div className="alert alert-error">{submitError}</div> : null}
      {txHash ? (
        <div className="alert alert-info">
          Transaction submitted:{' '}
          <a className="link" href={`https://sepolia.etherscan.io/tx/${txHash}`} target="_blank" rel="noreferrer">
            {txHash.slice(0, 10)}...
          </a>
        </div>
      ) : null}

      <div className="question-list">
        {QUESTIONS.map((q) => (
          <div key={q.id} className="question-card">
            <h3 className="question-title">
              {q.id + 1}. {q.title}
            </h3>
            <div className="options">
              {q.options.map((opt, idx) => {
                const selected = answers[q.id] === idx;
                return (
                  <label key={idx} className={`option ${selected ? 'selected' : ''}`}>
                    <input
                      type="radio"
                      name={`q-${q.id}`}
                      value={idx}
                      checked={selected}
                      onChange={() => {
                        setAnswers((prev) => {
                          const next = [...prev];
                          next[q.id] = idx;
                          return next;
                        });
                      }}
                      disabled={Boolean(hasSubmitted)}
                    />
                    <span className="option-text">{opt}</span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="actions">
        <button
          type="button"
          onClick={submitAnswers}
          disabled={!canSubmit || isEncrypting || isConfirming}
          className="primary-button"
        >
          {zamaLoading ? 'Initializing encryption...' : null}
          {!zamaLoading && isEncrypting ? 'Encrypting & registering...' : null}
          {!zamaLoading && !isEncrypting && isConfirming ? 'Confirming transaction...' : null}
          {!zamaLoading && !isEncrypting && !isConfirming ? (hasSubmitted ? 'Already submitted' : 'Submit answers') : null}
        </button>
      </div>

      <div className="notice">
        <h4 className="notice-title">How privacy works</h4>
        <ul className="notice-list">
          <li>Your answers are encrypted in your browser.</li>
          <li>The contract updates encrypted counters on-chain.</li>
          <li>Results become publicly decryptable only when a question is requested.</li>
        </ul>
      </div>
    </div>
  );
}
