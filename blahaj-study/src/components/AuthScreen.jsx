import { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, HardDrive, KeyRound, Loader2, LogIn, Mail, MailCheck, UserPlus } from 'lucide-react';
import { PlushBlahaj, SpeechBubble } from './BlahajMascot';
import { PROGRAMS } from '../data/programs';
import { cx } from '../utils/helpers';

/** Supabase error → cozy, clear message. */
function friendlyAuthError(err) {
  const m = String(err?.message ?? err ?? '');
  if (/invalid login credentials/i.test(m)) return 'That email or password doesn’t match~ (｡•́︿•̀｡) try again?';
  if (/email not confirmed/i.test(m)) return 'Please confirm your email first. Check your inbox (and spam) ✉️';
  if (/already registered|already exists/i.test(m)) return 'That email already has an account. Try logging in instead~';
  if (/password should be at least|weak password/i.test(m)) return 'Your password needs at least 6 characters~';
  if (/unable to validate email|invalid email|email address .* is invalid/i.test(m)) return 'Hmm, that email doesn’t look right~';
  if (/rate limit|too many|security purposes/i.test(m)) return 'Too many tries. Wait a minute, then try again ( ˘ᵕ˘ )';
  if (/failed to fetch|network|load failed/i.test(m)) return 'Can’t reach the server. Check your internet~';
  if (/signups not allowed|signup is disabled/i.test(m)) return 'New sign-ups are turned off for this app right now.';
  return m || 'Something went wrong~ please try again.';
}

const LINES = {
  login: 'welcome back~ I missed you ♡',
  signup: 'a new study buddy?! yay~ ( ˙꒳˙ )',
  forgot: 'it happens to every shark~ I’ll send a reset link ✉️',
  reset: 'pick a new password~ something only you know ♡',
  peek: 'I’m not looking, promise~ (˶ᵕ ᵕ˶)',
};

/**
 * mode: 'login' | 'signup' | 'forgot' | 'reset' (reset = arrived from the password-reset email)
 */
export default function AuthScreen({ client, initialMode = 'login', onUseDevice, onPasswordUpdated }) {
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [program, setProgram] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(null); // { kind: 'confirm' | 'sent' | 'updated', text }
  const [pwFocus, setPwFocus] = useState(false);
  const [happy, setHappy] = useState(false);

  const switchMode = (m) => {
    setMode(m);
    setError('');
    setNotice(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setNotice(null);
    const em = email.trim();
    if (mode !== 'reset' && !/^\S+@\S+\.\S+$/.test(em)) return setError('Please enter a valid email~');
    if ((mode === 'login' || mode === 'signup' || mode === 'reset') && password.length < 6)
      return setError('Your password needs at least 6 characters~');
    setBusy(true);
    try {
      if (mode === 'login') {
        const { error: err } = await client.auth.signInWithPassword({ email: em, password });
        if (err) throw err;
        setHappy(true); // the session listener takes it from here
      } else if (mode === 'signup') {
        const { data, error: err } = await client.auth.signUp({
          email: em,
          password,
          options: {
            data: { display_name: name.trim(), program: program || null },
            emailRedirectTo: window.location.origin,
          },
        });
        if (err) throw err;
        // Supabase returns a user with no identities when the email is already taken (privacy mode)
        if (data.user && data.user.identities?.length === 0) throw new Error('User already registered');
        if (!data.session) setNotice({ kind: 'confirm', text: `We sent a confirmation link to ${em}. Open it, then log in here~` });
        else setHappy(true);
      } else if (mode === 'forgot') {
        const { error: err } = await client.auth.resetPasswordForEmail(em, { redirectTo: window.location.origin });
        if (err) throw err;
        setNotice({ kind: 'sent', text: `If ${em} has an account, a reset link is on its way ✉️` });
      } else if (mode === 'reset') {
        const { error: err } = await client.auth.updateUser({ password });
        if (err) throw err;
        setNotice({ kind: 'updated', text: 'Password updated~ you’re all set ♡' });
        setTimeout(() => onPasswordUpdated?.(), 900);
      }
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setBusy(true);
    try {
      const { error: err } = await client.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: window.location.origin } });
      if (err) throw err;
      setNotice({ kind: 'confirm', text: 'Sent again~ check your inbox (and spam) ✉️' });
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const mood = happy ? 'happy' : pwFocus && !showPw ? 'yawn' : error ? 'idle' : mode === 'signup' ? 'proud' : 'idle';
  const line = error ? 'oh no~ see the note below ♡' : pwFocus && !showPw ? LINES.peek : LINES[mode];
  const title = { login: 'Welcome back', signup: 'Create your account', forgot: 'Reset your password', reset: 'Set a new password' }[mode];

  return (
    <div className="flex min-h-screen items-center justify-center bg-haj-ice px-4 py-8">
      <div className="pointer-events-none fixed -left-24 -top-24 h-72 w-72 rounded-full bg-haj-mist" />
      <div className="pointer-events-none fixed -bottom-24 -right-16 h-64 w-64 rounded-full bg-haj-coral/15" />

      <main className="relative w-full max-w-md">
        <div className="mb-2 flex items-end justify-center gap-2">
          <PlushBlahaj mood={mood} swimming={busy} className="w-32 shrink-0 sm:w-36" />
          <SpeechBubble text={line} tail="left" compact className="mb-6 max-w-[13rem]" />
        </div>

        <div className="card p-5 sm:p-7">
          <h1 className="text-center text-2xl font-black tracking-tight text-haj-deep">{title}</h1>
          <p className="mb-5 text-center text-sm font-bold text-haj-muted">
            {mode === 'reset' ? 'Almost there~' : 'Your notes, cards, formulas & schedule, saved to the cloud ☁️'}
          </p>

          {(mode === 'login' || mode === 'signup') && (
            <div className="mb-4 grid grid-cols-2 gap-1 rounded-2xl bg-haj-mist p-1" role="tablist">
              {[
                ['login', 'Log in', LogIn],
                ['signup', 'Sign up', UserPlus],
              ].map(([m, label, Icon]) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => switchMode(m)}
                  className={cx('flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-extrabold transition', mode === m ? 'bg-white text-haj-deep shadow-soft' : 'text-haj-muted hover:text-haj-deep')}
                >
                  <Icon size={15} /> {label}
                </button>
              ))}
            </div>
          )}

          {notice ? (
            <div className="space-y-4 text-center" role="status">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-haj-mist text-haj">
                <MailCheck size={26} />
              </div>
              <p className="text-sm font-bold text-haj-ink">{notice.text}</p>
              {notice.kind === 'confirm' && (
                <div className="flex flex-col gap-2">
                  <button type="button" className="btn-primary" onClick={() => switchMode('login')}>
                    <LogIn size={16} /> I confirmed, log me in
                  </button>
                  <button type="button" className="btn-soft" onClick={resend} disabled={busy}>
                    {busy ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />} Resend email
                  </button>
                </div>
              )}
              {notice.kind === 'sent' && (
                <button type="button" className="btn-soft" onClick={() => switchMode('login')}>
                  <ArrowLeft size={16} /> Back to log in
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-3" noValidate>
              {mode === 'signup' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="auth-name">Name / nickname</label>
                    <input id="auth-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="What should I call you?" autoComplete="nickname" />
                  </div>
                  <div>
                    <label className="label" htmlFor="auth-program">Program</label>
                    <select id="auth-program" className="input" value={program} onChange={(e) => setProgram(e.target.value)}>
                      <option value="">Choose later</option>
                      {PROGRAMS.filter((p) => p.id !== 'custom').map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.emoji} {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {mode !== 'reset' && (
                <div>
                  <label className="label" htmlFor="auth-email">Email</label>
                  <input
                    id="auth-email"
                    type="email"
                    className="input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    inputMode="email"
                    placeholder="you@school.edu"
                    autoFocus
                    required
                  />
                </div>
              )}

              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between">
                    <label className="label" htmlFor="auth-password">{mode === 'reset' ? 'New password' : 'Password'}</label>
                    {mode === 'login' && (
                      <button type="button" className="mb-1.5 text-xs font-extrabold text-haj hover:text-haj-deep" onClick={() => switchMode('forgot')}>
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPw ? 'text' : 'password'}
                      className="input pr-11"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onFocus={() => setPwFocus(true)}
                      onBlur={() => setPwFocus(false)}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      placeholder={mode === 'login' ? '••••••••' : 'At least 6 characters'}
                      minLength={6}
                      required
                    />
                    <button
                      type="button"
                      className="icon-btn absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? 'Hide password' : 'Show password'}
                    >
                      {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <p className="animate-pop-in rounded-2xl bg-haj-coral/15 px-3 py-2.5 text-sm font-bold text-haj-coral-deep" role="alert">
                  {error}
                  {/confirm your email/i.test(error) && (
                    <button type="button" className="ml-1 underline underline-offset-2" onClick={resend}>
                      Resend link
                    </button>
                  )}
                </p>
              )}

              <button type="submit" className="btn-primary w-full !py-3" disabled={busy}>
                {busy ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : mode === 'signup' ? (
                  <UserPlus size={18} />
                ) : mode === 'forgot' ? (
                  <Mail size={18} />
                ) : mode === 'reset' ? (
                  <KeyRound size={18} />
                ) : (
                  <LogIn size={18} />
                )}
                {busy
                  ? { login: 'Logging in…', signup: 'Creating your account…', forgot: 'Sending…', reset: 'Saving…' }[mode]
                  : { login: 'Log in', signup: 'Create account', forgot: 'Send reset link', reset: 'Save new password' }[mode]}
              </button>

              {mode === 'forgot' && (
                <button type="button" className="btn-soft w-full" onClick={() => switchMode('login')}>
                  <ArrowLeft size={16} /> Back to log in
                </button>
              )}
              {mode === 'signup' && <p className="text-center text-[11px] text-haj-muted">New accounts start with a starter course for your program~</p>}
            </form>
          )}
        </div>

        {onUseDevice && mode !== 'reset' && (
          <button type="button" onClick={onUseDevice} className="mx-auto mt-4 flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold text-haj-muted transition hover:bg-white hover:text-haj-deep">
            <HardDrive size={14} /> Use without an account (this device only)
          </button>
        )}
      </main>
    </div>
  );
}
