/**
 * Approve USDC spending for x402 payments on Base Sepolia
 *
 * Usage:
 *   PRIVATE_KEY=0x... bun run scripts/approve-usdc.ts
 */

import { createPublicClient, createWalletClient, http, formatUnits, parseUnits } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { baseSepolia } from 'viem/chains';

const PRIVATE_KEY = process.env.PRIVATE_KEY;

// Base Sepolia USDC contract
const USDC_ADDRESS = '0x036CbD53842c5426634e7929541eC2318f3dCF7e';
const USDC_DECIMALS = 6;

// x402 uses a payment verifier contract - we need to approve it
// The facilitator settles payments, so we approve a large amount for convenience
const APPROVE_AMOUNT = parseUnits('1000', USDC_DECIMALS); // 1000 USDC

const ERC20_ABI = [
  {
    inputs: [{ name: 'account', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'approve',
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    name: 'allowance',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

if (!PRIVATE_KEY) {
  console.error('Error: PRIVATE_KEY environment variable is required');
  console.error('Usage: PRIVATE_KEY=0x... bun run scripts/approve-usdc.ts');
  process.exit(1);
}

async function main() {
  const account = privateKeyToAccount(PRIVATE_KEY as `0x${string}`);
  console.log(`Wallet address: ${account.address}`);
  console.log(`Network: Base Sepolia\n`);

  const publicClient = createPublicClient({
    chain: baseSepolia,
    transport: http(),
  });

  const walletClient = createWalletClient({
    account,
    chain: baseSepolia,
    transport: http(),
  });

  // Check current allowance for the wallet itself (x402 uses permit/signature-based payments)
  // But let's also check balance
  const balance = await publicClient.readContract({
    address: USDC_ADDRESS,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: [account.address],
  });

  console.log(`USDC balance: ${formatUnits(balance, USDC_DECIMALS)} USDC`);

  if (balance < parseUnits('0.01', USDC_DECIMALS)) {
    console.error('\nInsufficient USDC balance. Get testnet USDC from https://faucet.circle.com/');
    process.exit(1);
  }

  console.log('\nNote: x402 uses EIP-712 permit signatures for payments.');
  console.log('No on-chain approval transaction is needed.');
  console.log('If payments are failing, check:');
  console.log('  1. USDC balance is sufficient');
  console.log('  2. Facilitator URL is correct');
  console.log('  3. Network matches (base-sepolia)');
}

main().catch(console.error);
