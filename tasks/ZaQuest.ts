import { task } from "hardhat/config";
import type { TaskArguments } from "hardhat/types";
import { createInstance, SepoliaConfig } from "@zama-fhe/relayer-sdk/node";

task("task:zaquest:address", "Prints the ZaQuest address").setAction(async function (_taskArguments: TaskArguments, hre) {
  const { deployments } = hre;
  const zaQuest = await deployments.get("ZaQuest");
  console.log("ZaQuest address is " + zaQuest.address);
});

task("task:zaquest:submit", "Submits encrypted answers for the 5-question questionnaire")
  .addOptionalParam("address", "Optionally specify the ZaQuest contract address")
  .addParam("q0", "Answer index for question 0")
  .addParam("q1", "Answer index for question 1")
  .addParam("q2", "Answer index for question 2")
  .addParam("q3", "Answer index for question 3")
  .addParam("q4", "Answer index for question 4")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments, fhevm } = hre;

    await fhevm.initializeCLIApi();

    const zaQuestDeployment = taskArguments.address
      ? { address: taskArguments.address }
      : await deployments.get("ZaQuest");
    console.log(`ZaQuest: ${zaQuestDeployment.address}`);

    const signers = await ethers.getSigners();
    const signer = signers[0];

    const answers = [
      parseInt(taskArguments.q0),
      parseInt(taskArguments.q1),
      parseInt(taskArguments.q2),
      parseInt(taskArguments.q3),
      parseInt(taskArguments.q4),
    ];
    if (answers.some((v) => !Number.isInteger(v) || v < 0 || v >= 4)) {
      throw new Error(`Answers must be integers in range [0..3]`);
    }

    const encryptedInput = await answers
      .reduce((buffer, value) => buffer.add8(value), fhevm.createEncryptedInput(zaQuestDeployment.address, signer.address))
      .encrypt();

    const zaQuestContract = await ethers.getContractAt("ZaQuest", zaQuestDeployment.address);
    const tx = await zaQuestContract
      .connect(signer)
      .submitAnswers(
        encryptedInput.handles[0],
        encryptedInput.handles[1],
        encryptedInput.handles[2],
        encryptedInput.handles[3],
        encryptedInput.handles[4],
        encryptedInput.inputProof,
      );

    console.log(`Wait for tx:${tx.hash}...`);
    const receipt = await tx.wait();
    console.log(`tx:${tx.hash} status=${receipt?.status}`);
    console.log(`ZaQuest submit succeeded!`);
  });

task("task:zaquest:make-public", "Makes a question results publicly decryptable")
  .addOptionalParam("address", "Optionally specify the ZaQuest contract address")
  .addParam("question", "Question id (0-4)")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments } = hre;

    const questionId = parseInt(taskArguments.question);
    if (!Number.isInteger(questionId) || questionId < 0 || questionId > 4) {
      throw new Error(`Argument --question must be an integer in range [0..4]`);
    }

    const zaQuestDeployment = taskArguments.address
      ? { address: taskArguments.address }
      : await deployments.get("ZaQuest");
    console.log(`ZaQuest: ${zaQuestDeployment.address}`);

    const signers = await ethers.getSigners();
    const signer = signers[0];

    const zaQuestContract = await ethers.getContractAt("ZaQuest", zaQuestDeployment.address);
    const tx = await zaQuestContract.connect(signer).makeQuestionResultsPublic(questionId);
    console.log(`Wait for tx:${tx.hash}...`);
    const receipt = await tx.wait();
    console.log(`tx:${tx.hash} status=${receipt?.status}`);
    console.log(`Question ${questionId} results are now public.`);
  });

task("task:zaquest:public-decrypt", "Fetches and decrypts publicly available results for a question (Sepolia only)")
  .addOptionalParam("address", "Optionally specify the ZaQuest contract address")
  .addParam("question", "Question id (0-4)")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments, fhevm } = hre;

    if (fhevm.isMock) {
      throw new Error(`Public decryption via Relayer is intended for Sepolia, not the mock network.`);
    }

    const questionId = parseInt(taskArguments.question);
    if (!Number.isInteger(questionId) || questionId < 0 || questionId > 4) {
      throw new Error(`Argument --question must be an integer in range [0..4]`);
    }

    const zaQuestDeployment = taskArguments.address
      ? { address: taskArguments.address }
      : await deployments.get("ZaQuest");
    console.log(`ZaQuest: ${zaQuestDeployment.address}`);

    const zaQuestContract = await ethers.getContractAt("ZaQuest", zaQuestDeployment.address);
    const options = Number(await zaQuestContract.optionCount(questionId));
    const handles = (await zaQuestContract.getEncryptedCounts(questionId)).slice(0, options);

    const instance = await createInstance(SepoliaConfig);
    const result = await instance.publicDecrypt(handles);

    const clearValues = result.clearValues as Record<string, bigint>;
    const ordered = handles.map((h: string) => clearValues[h]);

    console.log(`Question ${questionId} clear counts:`, ordered.map((v) => v?.toString?.() ?? String(v)));
  });
