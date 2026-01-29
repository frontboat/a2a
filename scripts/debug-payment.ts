/**
 * Debug script for x402 payment flow
 * Shows each step of the payment process
 */

import { x402Client, wrapFetchWithPayment } from '@x402/fetch';
import { ExactEvmScheme } from '@x402/evm/exact/client';
import { privateKeyToAccount } from 'viem/accounts';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000';
const PRIVATE_KEY = process.env.PRIVATE_KEY;

if (!PRIVATE_KEY) {
  console.error('Error: PRIVATE_KEY environment variable is required');
  process.exit(1);
}

async function main() {
  const account = privateKeyToAccount(PRIVATE_KEY as `0x${string}`);
  console.log(`Wallet: ${account.address}`);
  console.log(`Target: ${BASE_URL}/entrypoints/work/invoke\n`);

  // Step 1: Make initial request to get 402 response
  console.log('Step 1: Getting payment requirements...');
  const initialResponse = await fetch(`${BASE_URL}/entrypoints/work/invoke`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jobName: 'debug-job' }),
  });

  console.log(`  Status: ${initialResponse.status}`);

  if (initialResponse.status !== 402) {
    console.log('  Expected 402, got:', await initialResponse.text());
    return;
  }

  const paymentRequirements = await initialResponse.json();
  console.log('  Payment requirements:');
  console.log(JSON.stringify(paymentRequirements, null, 2));

  // Step 2: Create x402 client with lifecycle hooks
  console.log('\nStep 2: Creating x402 client with EVM scheme...');

  const client = new x402Client()
    .register('eip155:*', new ExactEvmScheme(account))
    .onBeforePaymentCreation(async (ctx) => {
      console.log('  [hook] Creating payment for:', ctx.selectedRequirements.network);
    })
    .onAfterPaymentCreation(async (ctx) => {
      console.log('  [hook] Payment created, version:', ctx.paymentPayload.x402Version);
    });

  const x402Fetch = wrapFetchWithPayment(fetch, client);
  console.log('  Client created');

  // Step 3: Make paid request
  console.log('\nStep 3: Making paid request...');
  try {
    const paidResponse = await x402Fetch(`${BASE_URL}/entrypoints/work/invoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobName: 'debug-job' }),
    });

    console.log(`  Status: ${paidResponse.status}`);
    const responseText = await paidResponse.text();
    console.log('  Response:', responseText);
  } catch (error) {
    console.error('  Error:', error);
  }
}

main().catch(console.error);
