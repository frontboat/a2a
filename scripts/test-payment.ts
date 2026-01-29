/**
 * Test script for the paid work endpoint
 *
 * Usage:
 *   PRIVATE_KEY=0x... bun run scripts/test-payment.ts
 *
 * The private key should have USDC on Base Sepolia testnet.
 * Get testnet USDC from: https://faucet.circle.com/
 */

import { wrapFetchWithPayment } from 'x402-fetch';
import { createWalletClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { baseSepolia } from 'viem/chains';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000';
const PRIVATE_KEY = process.env.PRIVATE_KEY;

if (!PRIVATE_KEY) {
  console.error('Error: PRIVATE_KEY environment variable is required');
  console.error('Usage: PRIVATE_KEY=0x... bun run scripts/test-payment.ts');
  process.exit(1);
}

async function main() {
  console.log('Setting up wallet...');

  const account = privateKeyToAccount(PRIVATE_KEY as `0x${string}`);
  console.log(`Wallet address: ${account.address}`);

  // Create viem wallet client
  const walletClient = createWalletClient({
    account,
    chain: baseSepolia,
    transport: http(),
  });

  // Use old x402-fetch which matches the server's x402 v1 format
  const x402Fetch = wrapFetchWithPayment(fetch, walletClient);

  console.log(`\nTesting paid work endpoint at ${BASE_URL}/entrypoints/work/invoke`);
  console.log('This will cost $0.01 USDC on Base Sepolia\n');

  try {
    const response = await x402Fetch(`${BASE_URL}/entrypoints/work/invoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobName: 'test-job-from-script' }),
    });

    console.log(`Response status: ${response.status}`);

    if (response.ok) {
      const result = await response.json();
      console.log('Success! Work completed:');
      console.log(JSON.stringify(result, null, 2));
    } else {
      const error = await response.text();
      console.error('Request failed:');
      console.error(error);
    }
  } catch (error) {
    console.error('Error making request:', error);
  }
}

main();
