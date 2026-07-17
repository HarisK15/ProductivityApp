import { useState } from 'react';
import type { AsyncSocialAdapter, AuthState } from '../../social/AsyncSocialAdapter';

/**
 * Shown on the Friends screen when a real backend is configured. In its full
 * form it gates sign-in (email magic link); in compact form it shows your
 * friend code and an "add friend by code" box for a signed-in user.
 */
export function FriendsAuthPanel({
  social,
  auth,
  compact,
  onChanged,
}: {
  social: AsyncSocialAdapter;
  auth?: AuthState;
  compact?: boolean;
  onChanged?: () => void;
}): JSX.Element {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const flash = (m: string) => {
    setMsg(m);
    window.setTimeout(() => setMsg(null), 3500);
  };

  const signIn = async () => {
    if (!email.trim()) return;
    setBusy(true);
    try {
      await social.signInWithEmail(email.trim());
      flash('Check your email for a magic sign-in link.');
    } catch {
      flash('Could not send the link. Check the address and try again.');
    } finally {
      setBusy(false);
    }
  };

  const addFriend = async () => {
    if (!code.trim() || !social.addFriendByCode) return;
    setBusy(true);
    const ok = await social.addFriendByCode(code.trim());
    setBusy(false);
    if (ok) {
      setCode('');
      flash('Friend added!');
      onChanged?.();
    } else {
      flash('No one found with that code.');
    }
  };

  if (compact && auth?.status === 'signed-in') {
    return (
      <div className="glass mb-4 rounded-3xl p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-star-white/90">Your friend code</p>
            <p className="font-display text-2xl tracking-widest text-star-gold">{auth.friendCode ?? '••••••'}</p>
          </div>
          <button
            type="button"
            onClick={() => void social.signOut()}
            className="rounded-xl bg-white/[0.06] px-3 py-1.5 text-xs text-star-blue/70"
          >
            Sign out
          </button>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Add a friend's code…"
            maxLength={6}
            className="flex-1 rounded-2xl bg-white/[0.04] px-3 py-2.5 text-sm uppercase tracking-widest text-star-white placeholder:text-star-blue/40 placeholder:normal-case placeholder:tracking-normal outline-none focus:bg-white/[0.07]"
          />
          <button
            type="button"
            onClick={addFriend}
            disabled={busy || code.length < 4}
            className="rounded-2xl bg-aurora-teal/20 px-4 py-2.5 text-sm text-aurora-teal disabled:opacity-40"
          >
            Add
          </button>
        </div>
        {msg && <p className="mt-2 text-center text-xs text-aurora-teal">{msg}</p>}
      </div>
    );
  }

  return (
    <div className="glass rounded-3xl p-6 text-center">
      <p className="font-display text-lg text-star-white">Sign in to see friends</p>
      <p className="mx-auto mt-1 max-w-xs text-sm text-star-blue/60">
        We&apos;ll email you a magic link — no password. Your friends&apos; skies and streaks appear here once you connect.
      </p>
      <div className="mt-4 flex flex-col gap-2">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void signIn()}
          placeholder="you@example.com"
          className="rounded-2xl bg-white/[0.04] px-3 py-2.5 text-sm text-star-white placeholder:text-star-blue/40 outline-none focus:bg-white/[0.07]"
        />
        <button
          type="button"
          onClick={signIn}
          disabled={busy || !email.trim()}
          className="rounded-2xl bg-star-gold/20 px-4 py-2.5 text-sm text-star-gold disabled:opacity-40"
        >
          {busy ? 'Sending…' : 'Send magic link'}
        </button>
      </div>
      {msg && <p className="mt-3 text-sm text-aurora-teal">{msg}</p>}
    </div>
  );
}
