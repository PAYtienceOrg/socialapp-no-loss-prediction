/**
 * The practice wallet: a Solana keypair, plus an EVM key for Base, made on this device and kept in
 * the device's secure storage (Keychain / Keystore). PAYtience never sees either key. Test networks only.
 */
import './polyfills';

import { Keypair } from '@solana/web3.js';
import { Buffer } from 'buffer';
import * as ExpoCrypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { bytesToHex, type LocalAccount } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

const KEY = 'paytience.wallet.v1';
const EVM_KEY = 'paytience.evm.v1';

async function read(key = KEY): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}
async function write(v: string | null, key = KEY): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      if (v == null) globalThis.localStorage?.removeItem(key);
      else globalThis.localStorage?.setItem(key, v);
    } catch {
      /* storage unavailable */
    }
    return;
  }
  if (v == null) await SecureStore.deleteItemAsync(key);
  else await SecureStore.setItemAsync(key, v);
}

export async function loadWallet(): Promise<Keypair | null> {
  const raw = await read().catch(() => null);
  if (!raw) return null;
  try {
    return Keypair.fromSecretKey(Uint8Array.from(Buffer.from(raw, 'base64')));
  } catch {
    return null;
  }
}

export async function createWallet(): Promise<Keypair> {
  // seed straight from the device's secure random source, not the library's own lookup of `crypto`
  const kp = Keypair.fromSeed(ExpoCrypto.getRandomBytes(32));
  await write(Buffer.from(kp.secretKey).toString('base64'));
  return kp;
}

export async function deleteWallet(): Promise<void> {
  await write(null);
}

/** The Base (EVM) key, if this device has one. Made only on the first Base action. */
export async function loadEvmWallet(): Promise<LocalAccount | null> {
  const raw = await read(EVM_KEY).catch(() => null);
  if (!raw || !/^0x[0-9a-fA-F]{64}$/.test(raw)) return null;
  try {
    return privateKeyToAccount(raw as `0x${string}`);
  } catch {
    return null;
  }
}

export async function createEvmWallet(): Promise<LocalAccount> {
  const pk = bytesToHex(ExpoCrypto.getRandomBytes(32));
  const account = privateKeyToAccount(pk);
  await write(pk, EVM_KEY);
  return account;
}
