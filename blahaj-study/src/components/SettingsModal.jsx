import { useEffect, useState } from 'react';
import { Anchor, Bell, BellOff, Check, Cloud, Download, HardDrive, Lightbulb, LightbulbOff, Loader2, LogIn, LogOut, Monitor, Shirt, Smartphone, UploadCloud, UserRound, Waves, X } from 'lucide-react';
import SyncIndicator from './SyncIndicator';
import { PlushBlahaj } from './BlahajMascot';
import { ProgramPill } from './ProgramPicker';
import { notificationsSupported } from '../utils/notify';
import { cx } from '../utils/helpers';

const isStandalone = () =>
  typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true);
const platform = () => {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios';
  if (/android/i.test(ua)) return 'android';
  return 'desktop';
};

const STEPS = {
  ios: ['Open this page in Safari', 'Tap the Share button (square with an arrow)', 'Choose “Add to Home Screen”, then “Add”'],
  android: ['Open this page in Chrome', 'Tap the ⋮ menu (top right)', 'Choose “Install app” or “Add to Home screen”'],
  desktop: ['Open this page in Chrome or Edge', 'Click the install icon at the right of the address bar', 'Or open the ⋮ menu → “Install Blåhaj Study”'],
};

/** "Install as app" instructions + native prompt when the browser offers one. */
export function InstallGuide({ installPrompt, onInstalled }) {
  const [tab, setTab] = useState(platform());
  const installed = isStandalone();
  return (
    <div className="space-y-3">
      {installed ? (
        <p className="flex items-center gap-2 rounded-2xl bg-haj-mist px-3 py-2.5 text-sm font-extrabold text-haj-deep">
          <Check size={16} /> You’re already using Blåhaj as an app~ ♡
        </p>
      ) : (
        installPrompt && (
          <button
            type="button"
            className="btn-primary w-full"
            onClick={async () => {
              installPrompt.prompt();
              const choice = await installPrompt.userChoice.catch(() => null);
              if (choice?.outcome === 'accepted') onInstalled?.();
            }}
          >
            <Download size={16} /> Install Blåhaj Study
          </button>
        )
      )}
      <div className="inline-flex rounded-xl bg-haj-mist p-0.5 text-xs font-extrabold">
        {[
          ['android', 'Android', Smartphone],
          ['ios', 'iPhone / iPad', Smartphone],
          ['desktop', 'Computer', Monitor],
        ].map(([id, label, Icon]) => (
          <button key={id} type="button" onClick={() => setTab(id)} className={cx('flex items-center gap-1 rounded-lg px-2.5 py-1.5', tab === id ? 'bg-white text-haj-deep shadow-soft' : 'text-haj-muted')}>
            <Icon size={12} /> {label}
          </button>
        ))}
      </div>
      <ol className="space-y-1.5 text-sm">
        {STEPS[tab].map((s, i) => (
          <li key={i} className="flex gap-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-haj text-[10px] font-black text-white">{i + 1}</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
      <p className="text-[11px] text-haj-muted">Installing works on the deployed site (e.g. Vercel). Embedded previews can’t be installed.</p>
    </div>
  );
}

/** Account: who's signed in, save state, upload this device's data, sign out. */
function AccountSection({ account, onUploadLocal, canUploadLocal }) {
  const [busy, setBusy] = useState(null); // 'signout' | 'upload'
  const [pending, setPending] = useState(0);
  const [uploaded, setUploaded] = useState(null);

  if (account?.mode !== 'cloud')
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-haj-line px-3 py-2.5">
        <HardDrive size={18} className="shrink-0 text-haj" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold text-haj-ink">Saved on this device only</p>
          <p className="text-xs text-haj-muted">{account?.canSignIn ? 'Sign in to back up and sync across devices~' : 'Cloud sync isn’t configured for this build.'}</p>
        </div>
        {account?.canSignIn && (
          <button type="button" className="btn-primary !py-1.5 text-xs" onClick={account.onSignIn}>
            <LogIn size={14} /> Sign in
          </button>
        )}
      </div>
    );

  const signOut = async (force = false) => {
    setBusy('signout');
    const res = await account.signOut({ force });
    if (res?.pending) setPending(res.pending);
    setBusy(null);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3 rounded-2xl border border-haj-line px-3 py-2.5">
        <Cloud size={18} className="shrink-0 text-haj" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-extrabold text-haj-ink">{account.email}</p>
          <SyncIndicator />
        </div>
        <button type="button" className="btn-soft !py-1.5 text-xs" onClick={() => signOut(false)} disabled={busy === 'signout'}>
          {busy === 'signout' ? <Loader2 size={14} className="animate-spin" /> : <LogOut size={14} />} Sign out
        </button>
      </div>
      {pending > 0 && (
        <div className="rounded-2xl bg-haj-coral/10 px-3 py-2.5 text-xs font-bold text-haj-ink" role="alert">
          {pending} change{pending === 1 ? ' hasn’t' : 's haven’t'} reached the cloud yet (you seem offline). Signing out now would lose {pending === 1 ? 'it' : 'them'}.
          <button type="button" className="ml-1 font-extrabold text-haj-coral-deep underline underline-offset-2" onClick={() => signOut(true)}>
            Sign out anyway
          </button>
        </div>
      )}
      {canUploadLocal && !uploaded && (
        <div className="flex items-center gap-3 rounded-2xl border border-dashed border-haj px-3 py-2.5">
          <UploadCloud size={18} className="shrink-0 text-haj" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold text-haj-ink">Study data on this device</p>
            <p className="text-xs text-haj-muted">Courses you made before signing in. Copy them into your account?</p>
          </div>
          <button
            type="button"
            className="btn-primary !py-1.5 text-xs"
            disabled={busy === 'upload'}
            onClick={async () => {
              setBusy('upload');
              setUploaded(await onUploadLocal());
              setBusy(null);
            }}
          >
            {busy === 'upload' ? <Loader2 size={14} className="animate-spin" /> : <UploadCloud size={14} />} Upload
          </button>
        </div>
      )}
      {uploaded && (
        <p className="flex items-center gap-2 rounded-2xl bg-haj-mist px-3 py-2.5 text-xs font-extrabold text-haj-deep">
          <Check size={14} /> Uploaded {uploaded.courses} course{uploaded.courses === 1 ? '' : 's'}, {uploaded.items} items and {uploaded.classes} class blocks ♡
        </p>
      )}
    </div>
  );
}

export default function SettingsModal({ open, onClose, profile, program, prefs, account, canUploadLocal, onUploadLocal, onProfileChange, onPrefChange, onOpenProgram, onOpenWardrobe, onToggleNotify, installPrompt }) {
  const [nick, setNick] = useState(profile?.nickname ?? '');
  useEffect(() => {
    if (open) setNick(profile?.nickname ?? '');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;

  const saveNick = () => {
    const v = nick.trim().slice(0, 24);
    if (v !== (profile?.nickname ?? '')) onProfileChange({ nickname: v });
  };

  const Row = ({ icon: Icon, title, sub, children }) => (
    <div className="flex items-center gap-3 rounded-2xl border border-haj-line px-3 py-2.5">
      <Icon size={18} className="shrink-0 text-haj" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-extrabold text-haj-ink">{title}</p>
        {sub && <p className="text-xs text-haj-muted">{sub}</p>}
      </div>
      {children}
    </div>
  );
  const Toggle = ({ on, onClick, label }) => (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onClick} className={cx('relative h-7 w-12 shrink-0 rounded-full transition', on ? 'bg-haj' : 'bg-haj-line')}>
      <span className={cx('absolute top-1 h-5 w-5 rounded-full bg-white shadow-soft transition-all', on ? 'left-6' : 'left-1')} />
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <div className="absolute inset-0 animate-fade-in bg-haj-ink/35 backdrop-blur-[2px]" onClick={() => (saveNick(), onClose())} />
      <div className="relative flex max-h-[94vh] w-full max-w-lg animate-pop-in flex-col overflow-hidden rounded-t-3xl bg-white shadow-lift sm:rounded-3xl">
        <div className="flex items-center gap-2 border-b border-haj-line px-4 py-3">
          <UserRound size={18} className="text-haj" />
          <h2 id="settings-title" className="flex-1 font-black text-haj-deep">Profile & settings</h2>
          <button type="button" className="icon-btn" onClick={() => (saveNick(), onClose())} aria-label="Close settings">
            <X size={18} />
          </button>
        </div>
        <div className="scrollbar-thin min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          <section className="flex items-center gap-3">
            <PlushBlahaj mood="happy" className="w-20 shrink-0" />
            <div className="min-w-0 flex-1">
              <label className="label" htmlFor="nickname">What should Blåhaj call you?</label>
              <input
                id="nickname"
                className="input"
                value={nick}
                maxLength={24}
                placeholder="Your name or nickname"
                onChange={(e) => setNick(e.target.value)}
                onBlur={saveNick}
                onKeyDown={(e) => e.key === 'Enter' && saveNick()}
              />
            </div>
          </section>

          <section className="space-y-2">
            <p className="label">Account</p>
            <AccountSection account={account} canUploadLocal={canUploadLocal} onUploadLocal={onUploadLocal} />
          </section>

          <section className="space-y-2">
            <p className="label">Study</p>
            <Row icon={UserRound} title="Program / Track" sub="Tunes examples, course ideas and starter content">
              <ProgramPill program={program} onClick={onOpenProgram} className="min-w-0 max-w-[10rem]" />
            </Row>
            <Row icon={Shirt} title="Wardrobe" sub={`${profile?.snacks ?? 0} snacks earned`}>
              <button type="button" className="btn-soft !py-1.5 text-xs" onClick={onOpenWardrobe}>
                Open
              </button>
            </Row>
          </section>

          <section className="space-y-2">
            <p className="label">Blåhaj</p>
            <Row icon={prefs.roam ? Waves : Anchor} title="Roam around the page" sub="Off = he stays in the header card">
              <Toggle on={prefs.roam} onClick={() => onPrefChange('roam', !prefs.roam)} label="Roam" />
            </Row>
            <Row icon={prefs.tips ? Lightbulb : LightbulbOff} title="Study tips & chatter" sub="Class reminders always stay on">
              <Toggle on={prefs.tips} onClick={() => onPrefChange('tips', !prefs.tips)} label="Tips" />
            </Row>
            {notificationsSupported() && (
              <Row icon={profile?.notify ? Bell : BellOff} title="Browser notifications" sub="Class alerts while the app is open">
                <Toggle on={!!profile?.notify} onClick={() => onToggleNotify(!profile?.notify)} label="Notifications" />
              </Row>
            )}
          </section>

          <section className="space-y-2">
            <p className="label">Install as an app</p>
            <InstallGuide installPrompt={installPrompt} />
          </section>
        </div>
      </div>
    </div>
  );
}
