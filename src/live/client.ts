import { DeskClient } from './api';
import { API_URL } from './config';

/** The PAYtience backend: quotes, co-signing and the devnet faucet. */
export const api = new DeskClient(API_URL);
