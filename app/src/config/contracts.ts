// export const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000' as const;
export const CONTRACT_ADDRESS = "0xC3F4B240328Ae1cA11C3E5C8B0c29beBC32304b4";
export const IS_CONTRACT_CONFIGURED = true;

export const CONTRACT_ABI = [
  { inputs: [], stateMutability: 'nonpayable', type: 'constructor' },
  {
    inputs: [{ internalType: 'address', name: 'user', type: 'address' }],
    name: 'AlreadySubmitted',
    type: 'error',
  },
  {
    inputs: [{ internalType: 'uint8', name: 'questionId', type: 'uint8' }],
    name: 'InvalidQuestion',
    type: 'error',
  },
  { inputs: [], name: 'ZamaProtocolUnsupported', type: 'error' },
  {
    anonymous: false,
    inputs: [{ indexed: true, internalType: 'address', name: 'user', type: 'address' }],
    name: 'AnswersSubmitted',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: 'uint8', name: 'questionId', type: 'uint8' },
      { indexed: true, internalType: 'address', name: 'requester', type: 'address' },
    ],
    name: 'QuestionResultsMadePublic',
    type: 'event',
  },
  {
    inputs: [],
    name: 'MAX_OPTIONS',
    outputs: [{ internalType: 'uint8', name: '', type: 'uint8' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'QUESTION_COUNT',
    outputs: [{ internalType: 'uint8', name: '', type: 'uint8' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'confidentialProtocolId',
    outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'uint8', name: 'questionId', type: 'uint8' }],
    name: 'getEncryptedCounts',
    outputs: [{ internalType: 'bytes32[4]', name: 'counts', type: 'bytes32[4]' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'address', name: 'user', type: 'address' }],
    name: 'hasSubmitted',
    outputs: [{ internalType: 'bool', name: '', type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'uint8', name: 'questionId', type: 'uint8' }],
    name: 'isQuestionPublic',
    outputs: [{ internalType: 'bool', name: '', type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'uint8', name: 'questionId', type: 'uint8' }],
    name: 'makeQuestionResultsPublic',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'uint8', name: 'questionId', type: 'uint8' }],
    name: 'optionCount',
    outputs: [{ internalType: 'uint8', name: '', type: 'uint8' }],
    stateMutability: 'pure',
    type: 'function',
  },
  {
    inputs: [
      { internalType: 'externalEuint8', name: 'q0', type: 'bytes32' },
      { internalType: 'externalEuint8', name: 'q1', type: 'bytes32' },
      { internalType: 'externalEuint8', name: 'q2', type: 'bytes32' },
      { internalType: 'externalEuint8', name: 'q3', type: 'bytes32' },
      { internalType: 'externalEuint8', name: 'q4', type: 'bytes32' },
      { internalType: 'bytes', name: 'inputProof', type: 'bytes' },
    ],
    name: 'submitAnswers',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
] as const;
