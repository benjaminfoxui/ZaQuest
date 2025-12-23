// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint8, euint32, externalEuint8} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title ZaQuest
/// @notice Encrypted on-chain questionnaire with per-question public results.
contract ZaQuest is ZamaEthereumConfig {
    uint8 public constant QUESTION_COUNT = 5;
    uint8 public constant MAX_OPTIONS = 4;

    mapping(address => bool) private _hasSubmitted;
    bool[QUESTION_COUNT] private _isQuestionPublic;

    // counts[questionId][optionId] => encrypted count
    euint32[MAX_OPTIONS][QUESTION_COUNT] private _counts;

    event AnswersSubmitted(address indexed user);
    event QuestionResultsMadePublic(uint8 indexed questionId, address indexed requester);

    error InvalidQuestion(uint8 questionId);
    error AlreadySubmitted(address user);

    constructor() {
        for (uint8 q = 0; q < QUESTION_COUNT; q++) {
            for (uint8 o = 0; o < MAX_OPTIONS; o++) {
                _counts[q][o] = FHE.asEuint32(0);
                FHE.allowThis(_counts[q][o]);
            }
        }
    }

    function optionCount(uint8 questionId) public pure returns (uint8) {
        if (questionId == 0) return 4;
        if (questionId == 1) return 3;
        if (questionId == 2) return 2;
        if (questionId == 3) return 4;
        if (questionId == 4) return 3;
        revert InvalidQuestion(questionId);
    }

    function hasSubmitted(address user) external view returns (bool) {
        return _hasSubmitted[user];
    }

    function isQuestionPublic(uint8 questionId) external view returns (bool) {
        _requireValidQuestion(questionId);
        return _isQuestionPublic[questionId];
    }

    function getEncryptedCounts(uint8 questionId) external view returns (bytes32[MAX_OPTIONS] memory counts) {
        _requireValidQuestion(questionId);
        for (uint8 i = 0; i < MAX_OPTIONS; i++) {
            counts[i] = euint32.unwrap(_counts[questionId][i]);
        }
    }

    function submitAnswers(
        externalEuint8 q0,
        externalEuint8 q1,
        externalEuint8 q2,
        externalEuint8 q3,
        externalEuint8 q4,
        bytes calldata inputProof
    ) external {
        if (_hasSubmitted[msg.sender]) revert AlreadySubmitted(msg.sender);

        euint8 a0 = FHE.fromExternal(q0, inputProof);
        euint8 a1 = FHE.fromExternal(q1, inputProof);
        euint8 a2 = FHE.fromExternal(q2, inputProof);
        euint8 a3 = FHE.fromExternal(q3, inputProof);
        euint8 a4 = FHE.fromExternal(q4, inputProof);

        _tally(0, a0);
        _tally(1, a1);
        _tally(2, a2);
        _tally(3, a3);
        _tally(4, a4);

        _hasSubmitted[msg.sender] = true;
        emit AnswersSubmitted(msg.sender);
    }

    function makeQuestionResultsPublic(uint8 questionId) external {
        _requireValidQuestion(questionId);
        if (_isQuestionPublic[questionId]) return;

        _isQuestionPublic[questionId] = true;

        uint8 options = optionCount(questionId);
        for (uint8 i = 0; i < options; i++) {
            FHE.makePubliclyDecryptable(_counts[questionId][i]);
        }

        emit QuestionResultsMadePublic(questionId, msg.sender);
    }

    function _tally(uint8 questionId, euint8 answer) internal {
        uint8 options = optionCount(questionId);
        for (uint8 i = 0; i < options; i++) {
            euint32 delta = FHE.select(
                FHE.eq(answer, FHE.asEuint8(i)),
                FHE.asEuint32(1),
                FHE.asEuint32(0)
            );

            _counts[questionId][i] = FHE.add(_counts[questionId][i], delta);
            FHE.allowThis(_counts[questionId][i]);
        }
    }

    function _requireValidQuestion(uint8 questionId) internal pure {
        if (questionId >= QUESTION_COUNT) revert InvalidQuestion(questionId);
    }
}
