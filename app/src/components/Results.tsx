import { useEffect, useMemo, useState } from 'react';
import { useAccount, useChainId } from 'wagmi';
import { Contract } from 'ethers';
import { sepolia } from 'wagmi/chains';
import type { Abi, Address } from 'viem';

import { CONTRACT_ADDRESS, CONTRACT_ABI, IS_CONTRACT_CONFIGURED } from '../config/contracts';
import { useZamaInstance } from '../hooks/useZamaInstance';
import { useEthersSigner } from '../hooks/useEthersSigner';
import { publicClient } from '../lib/publicClient';
import '../styles/Results.css';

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

export function Results() {
  const { address } = useAccount();
  const chainId = useChainId();
  const signerPromise = useEthersSigner();
  const { instance, isLoading: zamaLoading } = useZamaInstance();

  const [questionId, setQuestionId] = useState<number>(0);
  const [isPublic, setIsPublic] = useState<boolean | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [counts, setCounts] = useState<bigint[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  const question = QUESTIONS[questionId];

  const canRequestPublic = useMemo(() => {
    if (!address) return false;
    if (chainId !== sepolia.id) return false;
    if (!IS_CONTRACT_CONFIGURED) return false;
    if (!signerPromise) return false;
    return true;
  }, [address, chainId, signerPromise]);

  async function refreshIsPublic() {
    setError(null);
    if (!IS_CONTRACT_CONFIGURED) {
      setIsPublic(null);
      return;
    }
    try {
      const value = await publicClient.readContract({
        address: CONTRACT_ADDRESS as Address,
        abi: CONTRACT_ABI as unknown as Abi,
        functionName: 'isQuestionPublic',
        args: [questionId],
      });
      setIsPublic(Boolean(value));
    } catch (err) {
      console.error('Failed to read isQuestionPublic:', err);
      setIsPublic(null);
    }
  }

  async function requestPublicResults() {
    if (!canRequestPublic) return;
    setError(null);
    setTxHash(null);

    try {
      const signer = await signerPromise;
      if (!signer) throw new Error('Signer not available');

      const contract = new Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
      setIsPublishing(true);
      const tx = await contract.makeQuestionResultsPublic(questionId);
      setTxHash(tx.hash);
      await tx.wait();
      await refreshIsPublic();
    } catch (err) {
      console.error('Failed to request public results:', err);
      setError(err instanceof Error ? err.message : 'Transaction failed');
    } finally {
      setIsPublishing(false);
    }
  }

  async function decryptResults() {
    if (!instance) return;
    if (!IS_CONTRACT_CONFIGURED) {
      setError('Contract address is not configured. Deploy to Sepolia and update CONTRACT_ADDRESS.');
      return;
    }
    setError(null);
    setCounts(null);

    setIsDecrypting(true);
    try {
      const optionCount = Number(
        await publicClient.readContract({
          address: CONTRACT_ADDRESS as Address,
          abi: CONTRACT_ABI as unknown as Abi,
          functionName: 'optionCount',
          args: [questionId],
        }),
      );

      const handles = (await publicClient.readContract({
        address: CONTRACT_ADDRESS as Address,
        abi: CONTRACT_ABI as unknown as Abi,
        functionName: 'getEncryptedCounts',
        args: [questionId],
      })) as readonly `0x${string}`[];

      const selectedHandles = [...handles].slice(0, optionCount);

      const result = await instance.publicDecrypt(selectedHandles);
      const clearValues = result.clearValues as Record<string, bigint>;

      const decoded = selectedHandles.map((h) => BigInt(clearValues[h] ?? 0n));
      setCounts(decoded);
    } catch (err) {
      console.error('Failed to decrypt public results:', err);
      setError(
        err instanceof Error
          ? err.message
          : 'Decryption failed. If the request was just submitted, try again in a few seconds.',
      );
    } finally {
      setIsDecrypting(false);
    }
  }

  useEffect(() => {
    refreshIsPublic();
    setCounts(null);
  }, [questionId]);

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Results</h2>
          <p className="panel-subtitle">Request and decrypt results for a single question at a time.</p>
        </div>
      </div>

      {chainId !== sepolia.id ? (
        <div className="alert alert-warning">Switch your wallet to Sepolia to request results on-chain.</div>
      ) : null}

      {!IS_CONTRACT_CONFIGURED ? (
        <div className="alert alert-warning">
          Contract is not configured. Deploy to Sepolia and set `CONTRACT_ADDRESS` in `app/src/config/contracts.ts`.
        </div>
      ) : null}

      {error ? <div className="alert alert-error">{error}</div> : null}
      {txHash ? (
        <div className="alert alert-info">
          Transaction:{' '}
          <a className="link" href={`https://sepolia.etherscan.io/tx/${txHash}`} target="_blank" rel="noreferrer">
            {txHash.slice(0, 10)}...
          </a>
        </div>
      ) : null}

      <div className="results-controls">
        <label className="field">
          <span className="field-label">Question</span>
          <select
            className="select"
            value={questionId}
            onChange={(e) => setQuestionId(parseInt(e.target.value))}
          >
            {QUESTIONS.map((q) => (
              <option key={q.id} value={q.id}>
                {q.id + 1}. {q.title}
              </option>
            ))}
          </select>
        </label>

        <div className="chip-row">
          <span className="chip">
            Public:{' '}
            <strong>{isPublic === null ? 'Unknown' : isPublic ? 'Yes (decryptable)' : 'No'}</strong>
          </span>
        </div>

        <div className="button-row">
          <button
            type="button"
            className="secondary-button"
            onClick={requestPublicResults}
            disabled={!canRequestPublic || isPublishing}
          >
            {isPublishing ? 'Requesting...' : 'Request public results'}
          </button>

          <button
            type="button"
            className="primary-button"
            onClick={decryptResults}
            disabled={!instance || zamaLoading || !isPublic || isDecrypting}
          >
            {zamaLoading ? 'Initializing...' : isDecrypting ? 'Decrypting...' : 'Decrypt results'}
          </button>
        </div>
      </div>

      <div className="question-preview">
        <h3 className="question-title">
          {question.id + 1}. {question.title}
        </h3>

        <div className="results-grid">
          {question.options.map((opt, idx) => {
            const count = counts?.[idx];
            return (
              <div key={idx} className="result-card">
                <div className="result-option">{opt}</div>
                <div className="result-count">{count === undefined || count === null ? '—' : count.toString()}</div>
              </div>
            );
          })}
        </div>

        {!isPublic ? (
          <div className="notice notice-muted">
            Results are not publicly decryptable yet. Click "Request public results" and wait for the decryption to be
            available, then click "Decrypt results".
          </div>
        ) : null}
      </div>
    </div>
  );
}
