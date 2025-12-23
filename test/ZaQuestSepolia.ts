import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm, deployments } from "hardhat";
import { ZaQuest } from "../types";
import { expect } from "chai";

type Signers = {
  alice: HardhatEthersSigner;
};

describe("ZaQuestSepolia", function () {
  let signers: Signers;
  let zaQuestContract: ZaQuest;
  let zaQuestContractAddress: string;
  let step: number;
  let steps: number;

  function progress(message: string) {
    console.log(`${++step}/${steps} ${message}`);
  }

  before(async function () {
    if (fhevm.isMock) {
      console.warn(`This hardhat test suite can only run on Sepolia Testnet`);
      this.skip();
    }

    try {
      const zaQuestDeployment = await deployments.get("ZaQuest");
      zaQuestContractAddress = zaQuestDeployment.address;
      zaQuestContract = await ethers.getContractAt("ZaQuest", zaQuestDeployment.address);
    } catch (e) {
      (e as Error).message += ". Call 'npx hardhat deploy --network sepolia'";
      throw e;
    }

    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = { alice: ethSigners[0] };
  });

  beforeEach(async () => {
    step = 0;
    steps = 0;
  });

  it("exposes questionnaire configuration and supports public results calls", async function () {
    steps = 7;
    this.timeout(4 * 40000);

    progress(`ZaQuest=${zaQuestContractAddress}`);
    progress(`Check optionCount()...`);

    expect(await zaQuestContract.optionCount(0)).to.eq(4);
    expect(await zaQuestContract.optionCount(1)).to.eq(3);
    expect(await zaQuestContract.optionCount(2)).to.eq(2);
    expect(await zaQuestContract.optionCount(3)).to.eq(4);
    expect(await zaQuestContract.optionCount(4)).to.eq(3);

    progress(`Fetch encrypted counts handles for question 0...`);
    const handles = await zaQuestContract.getEncryptedCounts(0);
    expect(handles[0]).to.not.eq(undefined);

    progress(`Call makeQuestionResultsPublic(0) (idempotent)...`);
    const tx = await zaQuestContract.connect(signers.alice).makeQuestionResultsPublic(0);
    await tx.wait();

    progress(`Verify isQuestionPublic(0)...`);
    expect(await zaQuestContract.isQuestionPublic(0)).to.eq(true);
  });
});
