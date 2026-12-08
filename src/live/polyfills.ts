// Globals @solana/web3.js expects. Its crypto library keeps whatever `globalThis.crypto` is when it first loads,
// so every file that imports @solana/web3.js must import this first (route files do not load root-layout-first).
import { Buffer } from 'buffer';
import * as ExpoCrypto from 'expo-crypto';

const g = globalThis as unknown as { Buffer?: typeof Buffer; crypto?: { getRandomValues?: unknown } };
if (!g.Buffer) g.Buffer = Buffer;
if (!g.crypto) g.crypto = {};
if (typeof g.crypto.getRandomValues !== 'function') g.crypto.getRandomValues = ExpoCrypto.getRandomValues;
