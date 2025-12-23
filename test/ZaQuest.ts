import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm } from "hardhat";
import { ZaQuest, ZaQuest__factory } from "../types";
import { expect } from "chai";
import { FhevmType } from "@fhevm/hardhat-plugin";

type Signers = {
  deployer: HardhatEthersSigner;
  alice: HardhatEthersSigner;
  bob: HardhatEthersSigner;
};

async function deployFixture() {
  const factory = (await ethers.getContractFactory("ZaQuest")) as ZaQuest__factory;
  const zaQuestContract = (await factory.deploy()) as ZaQuest;
  const zaQuestContractAddress = await zaQuestContract.getAddress();

  return { zaQuestContract, zaQuestContractAddress };
}

describe("ZaQuest", function () {
  let signers: Signers;
  let zaQuestContract: ZaQuest;
  let zaQuestContractAddress: string;

  before(async function () {
    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = { deployer: ethSigners[0], alice: ethSigners[1], bob: ethSigners[2] };
  });

  beforeEach(async function () {
    // Check whether the tests are running against an FHEVM mock environment
    if (!fhevm.isMock) {
      console.warn(`This hardhat test suite cannot run on Sepolia Testnet`);
      this.skip();
    }

    ({ zaQuestContract, zaQuestContractAddress } = await deployFixture());
  });

  it("optionCount matches expected configuration", async function () {
    expect(await zaQuestContract.optionCount(0)).to.eq(4);
    expect(await zaQuestContract.optionCount(1)).to.eq(3);
    expect(await zaQuestContract.optionCount(2)).to.eq(2);
    expect(await zaQuestContract.optionCount(3)).to.eq(4);
    expect(await zaQuestContract.optionCount(4)).to.eq(3);
    await expect(zaQuestContract.optionCount(5)).to.be.reverted;
  });

  it("allows a user to submit answers only once", async function () {
    const encryptedAnswers = await fhevm
      .createEncryptedInput(zaQuestContractAddress, signers.alice.address)
      .add8(2)
      .add8(0)
      .add8(1)
      .add8(3)
      .add8(0)
      .encrypt();

    const tx = await zaQuestContract
      .connect(signers.alice)
      .submitAnswers(
        encryptedAnswers.handles[0],
        encryptedAnswers.handles[1],
        encryptedAnswers.handles[2],
        encryptedAnswers.handles[3],
        encryptedAnswers.handles[4],
        encryptedAnswers.inputProof,
      );
    await tx.wait();

    expect(await zaQuestContract.hasSubmitted(signers.alice.address)).to.eq(true);

    await expect(
      zaQuestContract
        .connect(signers.alice)
        .submitAnswers(
          encryptedAnswers.handles[0],
          encryptedAnswers.handles[1],
          encryptedAnswers.handles[2],
          encryptedAnswers.handles[3],
          encryptedAnswers.handles[4],
          encryptedAnswers.inputProof,
        ),
    ).to.be.reverted;
  });

  it("tallies encrypted counts and supports public results per question", async function () {
    const answers = [2, 0, 1, 3, 0];
    const encryptedAnswers = await fhevm
      .createEncryptedInput(zaQuestContractAddress, signers.alice.address)
      .add8(answers[0])
      .add8(answers[1])
      .add8(answers[2])
      .add8(answers[3])
      .add8(answers[4])
      .encrypt();

    const tx = await zaQuestContract
      .connect(signers.alice)
      .submitAnswers(
        encryptedAnswers.handles[0],
        encryptedAnswers.handles[1],
        encryptedAnswers.handles[2],
        encryptedAnswers.handles[3],
        encryptedAnswers.handles[4],
        encryptedAnswers.inputProof,
      );
    await tx.wait();

    for (let questionId = 0; questionId < 5; questionId++) {
      const publishTx = await zaQuestContract.connect(signers.bob).makeQuestionResultsPublic(questionId);
      await publishTx.wait();

      expect(await zaQuestContract.isQuestionPublic(questionId)).to.eq(true);

      const optionCount = Number(await zaQuestContract.optionCount(questionId));
      const handles = await zaQuestContract.getEncryptedCounts(questionId);

      const clearCounts: number[] = [];
      for (let optionId = 0; optionId < optionCount; optionId++) {
        const clear = await fhevm.publicDecryptEuint(FhevmType.euint32, handles[optionId]);
        clearCounts.push(Number(clear));
      }

      const expected = new Array(optionCount).fill(0);
      expected[answers[questionId]] = 1;
      expect(clearCounts).to.deep.eq(expected);
    }
  });
});
