/**
 * Check wallet balance and USDC status on Base Sepolia
 *
 * Usage:
 *   PRIVATE_KEY=0x... bun run scripts/check-wallet.ts
 */

import { createPublicClient, createWalletClient, http, formatUnits } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { baseSepolia } from 'viem/chains';

const PRIVATE_KEY = process.env.PRIVATE_KEY;

// Base Sepolia USDC contract
const USDC_ADDRESS = '0x036CbD53842c5426634e7929541eC2318f3dCF7e';
const USDC_DECIMALS = 6;

// Standard ERC20 ABI for balance check
const ERC20_ABI = [
  {
    inputs: [{ name: 'account', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

if (!PRIVATE_KEY) {
  console.error('Error: PRIVATE_KEY environment variable is required');
  console.error('Usage: PRIVATE_KEY=0x... bun run scripts/check-wallet.ts');
  process.exit(1);
}

async function main() {
  const account = privateKeyToAccount(PRIVATE_KEY as `0x${string}`);
  console.log(`Wallet address: ${account.address}`);
  console.log(`Network: Base Sepolia`);
  console.log();

  const publicClient = createPublicClient({
    chain: baseSepolia,
    transport: http(),
  });

  // Check ETH balance
  const ethBalance = await publicClient.getBalance({ address: account.address });
  console.log(`ETH balance: ${formatUnits(ethBalance, 18)} ETH`);

  // Check USDC balance
  const usdcBalance = await publicClient.readContract({
    address: USDC_ADDRESS,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: [account.address],
  });
  console.log(`USDC balance: ${formatUnits(usdcBalance, USDC_DECIMALS)} USDC`);

  console.log();
  console.log('To get testnet USDC, visit: https://faucet.circle.com/');
  console.log('Select "Base Sepolia" network');
}

main().catch(console.error);
