// Where a call lives on chain: Solana Explorer for Solana calls, Basescan for Base calls.
import { baseAddrUrl, baseTxUrl, DEPLOY } from '@/live/base';
import { explorerAddr, explorerTx } from '@/live/config';

import type { Call, Chain } from './feed';

export const CHAIN_NAME: Record<Chain, string> = { solana: 'Solana', base: 'Base' };
export const EXPLORER_NAME: Record<Chain, string> = { solana: 'Solana Explorer', base: 'Basescan' };
export const NETWORK_NAME: Record<Chain, string> = { solana: 'Solana devnet', base: 'Base Sepolia' };

export const txUrl = (chain: Chain, sig: string) => (chain === 'base' ? baseTxUrl(sig) : explorerTx(sig));
export const addrUrl = (chain: Chain, addr: string) => (chain === 'base' ? baseAddrUrl(addr) : explorerAddr(addr));

/** A Base position has no address of its own: it's an id on the PAYtience contract. */
export const callUrl = (c: Pick<Call, 'chain' | 'address'>) => (c.chain === 'base' ? baseAddrUrl(DEPLOY.paytience) : explorerAddr(c.address));
export const callRef = (c: Pick<Call, 'chain' | 'address'>) => (c.chain === 'base' ? `Position #${c.address.replace(/^base-/, '')}` : c.address);
