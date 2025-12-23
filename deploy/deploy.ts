import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";

const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;

  if (!deployer) {
    throw new Error(
      `Missing deployer account. For Sepolia deployments, set PRIVATE_KEY in .env (without using a mnemonic).`,
    );
  }

  const deployedZaQuest = await deploy("ZaQuest", {
    from: deployer,
    log: true,
  });

  console.log(`ZaQuest contract: `, deployedZaQuest.address);
};
export default func;
func.id = "deploy_zaquest"; // id required to prevent reexecution
func.tags = ["ZaQuest"];
