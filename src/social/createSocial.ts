import { MockSocialAdapter } from './MockSocialAdapter';
import { toAsyncSocial, type AsyncSocialAdapter } from './AsyncSocialAdapter';
import { isRemoteConfigured } from './remote/config';

/** The offline, deterministic mock — the instant default for every user. */
export function createLocalSocial(): AsyncSocialAdapter {
  return toAsyncSocial(new MockSocialAdapter());
}

/**
 * Dynamically load the Supabase-backed adapter. The dynamic import keeps
 * supabase-js out of the main bundle entirely, so users who never configure a
 * backend don't pay for it. Returns null when unconfigured or on error.
 */
export async function loadRemoteSocial(): Promise<AsyncSocialAdapter | null> {
  if (!isRemoteConfigured()) return null;
  try {
    const { RemoteSocialAdapter } = await import('./remote/RemoteSocialAdapter');
    return new RemoteSocialAdapter();
  } catch {
    return null;
  }
}
