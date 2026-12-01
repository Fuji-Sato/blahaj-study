import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Anchor, CalendarDays, Gamepad2, Layers, Menu, MessageCircle, Plus, Settings, Shirt, Sigma, Target, UserRound, Waves, X } from 'lucide-react';
import BlahajMascot from './components/BlahajMascot';
import RoamingBlahaj from './components/RoamingBlahaj';
import Sidebar, { Brand } from './components/Sidebar';
import PomodoroWidget from './components/PomodoroWidget';
import ConceptsTab from './components/ConceptsTab';
import FormulaVault from './components/FormulaVault';
import ProblemsTab from './components/ProblemsTab';
import GameTab from './components/GameTab';
import ProgramPicker, { ProgramPill } from './components/ProgramPicker';
import ImportStudio from './components/ImportStudio';
import ScheduleModal from './components/ScheduleModal';
import TodayCard, { ClassBadge } from './components/TodayCard';
import ClassBanner from './components/ClassBanner';
import ChatDrawer from './components/ChatDrawer';
import WardrobeModal from './components/WardrobeModal';
import SettingsModal from './components/SettingsModal';
import { OutfitContext } from './components/outfitContext';
import { useStudyData } from './hooks/useStudyData';
import { useProfile } from './hooks/useProfile';
import { usePomodoro } from './hooks/usePomodoro';
import { useMascot } from './hooks/useMascot';
import { usePrefs } from './hooks/usePrefs';
import { useSchedule, formatTime } from './hooks/useSchedule';
import { getProgram, programInfo } from './data/programs';
import { ITEMS } from './data/wardrobe';
import { tipFor } from './utils/guideTips';
import { greetingKey, setVoiceName, voice } from './utils/voice';
import { notify, requestNotifications } from './utils/notify';
import { ICON_192 } from './assets/appIcons';
import { cx } from './utils/helpers';
import SyncIndicator from './components/SyncIndicator';
import { migrateLocalToCloud } from './utils/migrateLocal';
import { localStorageAdapter } from './services/storage/localStorageAdapter';

const TABS = [
  { id: 'concepts', label: 'Concepts', icon: Layers },
  { id: 'formulas', label: 'Formulas', icon: Sigma },
  { id: 'problems', label: 'Problems', icon: Target },
  { id: 'games', label: 'Games', icon: Gamepad2 },
];

export default function App({ account = { mode: 'local' } }) {
  const data = useStudyData();
  const { profile, updateProfile, addSnacks } = useProfile();
  const [prefs, setPref] = usePrefs();
  const schedule = useSchedule();

  // the nickname flows into every line Blåhaj says
  setVoiceName(profile?.nickname);

  const guideRef = useRef(null);
  const onPomodoroEvent = useCallback((e) => {
    const guide = guideRef.current;
    if (!guide) return;
    if (e.type === 'start' && e.fresh)
      guide(`pomo-start-${e.mode}-${Date.now()}`, e.mode === 'focus' ? tipFor.focusStart() : tipFor.breakStart(), { cooldown: 0, target: 'timer' });
    if (e.type === 'complete')
      guide(`pomo-done-${e.mode}-${Date.now()}`, e.mode === 'focus' ? tipFor.focusDone() : tipFor.breakDone(), { cooldown: 0, duration: 9000, target: 'timer' });
  }, []);
  const pomodoro = usePomodoro({ onEvent: onPomodoroEvent });

  const baseMood = pomodoro.mode === 'break' ? 'sleepy' : pomodoro.running ? 'studying' : 'idle';
  const mascot = useMascot(baseMood, { tips: prefs.tips, chatter: prefs.roam });
  guideRef.current = mascot.guide;

  const [tab, setTab] = useState('concepts');
  const [conceptsView, setConceptsView] = useState('cards');
  const [gameMode, setGameMode] = useState('feed');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [importView, setImportView] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [bannerHidden, setBannerHidden] = useState(null);
  const [installPrompt, setInstallPrompt] = useState(null);

  const program = programInfo(profile);
  const migratedKey = account.userId ? `blahaj-study:migrated:${account.userId}` : null;
  const [canUploadLocal, setCanUploadLocal] = useState(
    () => account.mode === 'cloud' && localStorageAdapter.hasData() && !localStorage.getItem(migratedKey),
  );
  const uploadLocal = async () => {
    const res = await migrateLocalToCloud(account.backend);
    localStorage.setItem(migratedKey, '1');
    setCanUploadLocal(false);
    window.dispatchEvent(new Event('blahaj:data-changed')); // hooks re-read the (already updated) cloud mirror
    mascot.react('happy', `copied ${res.courses} course${res.courses === 1 ? '' : 's'} into your account~ ☁️♡`, 3500);
    return res;
  };
  const firstRun = !!profile && !profile.program;
  const anyModal = pickerOpen || scheduleOpen || !!importView || chatOpen || wardrobeOpen || settingsOpen;
  const { activeTopic, countsByTopic } = data;
  const counts = activeTopic ? countsByTopic[activeTopic.id] : null;
  const petShark = useCallback((r) => mascot.react(r.mood, voice(`pet_${r.id}`), 2400), [mascot.react]); // eslint-disable-line react-hooks/exhaustive-deps

  // capture the browser's install prompt (Chrome/Edge/Android) for the Install button
  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  // ---------- program / onboarding ----------
  const confirmProgram = async ({ programId, customLabel, addDeck, skipped, nickname }) => {
    await updateProfile({ program: programId, custom_program: customLabel, ...(nickname !== undefined ? { nickname } : {}) });
    if (nickname !== undefined) setVoiceName(nickname);
    setPickerOpen(false);
    const p = getProgram(programId);
    if (addDeck && p?.courses?.length) {
      await data.createStarterCourses(p.courses);
      setTab('concepts');
      setConceptsView('cards');
      mascot.react('happy', voice('starterCourses', { n: p.courses.length, s: p.courses.length === 1 ? '' : 's' }), 4000);
    } else if (!skipped) {
      mascot.react('proud', voice('programSet', { program: p?.id === 'custom' ? customLabel || 'Custom' : p?.label }), 3000);
    }
  };

  // ---------- snacks & wardrobe unlocks ----------
  const updateTopicWithSnacks = useCallback(
    (id, patch) => {
      const t = data.topics.find((x) => x.id === id);
      if (t && typeof patch.fish_fed === 'number' && patch.fish_fed > (t.fish_fed ?? 0)) addSnacks(patch.fish_fed - (t.fish_fed ?? 0));
      return data.updateTopic(id, patch);
    },
    [data.topics, data.updateTopic, addSnacks], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const prevSnacks = useRef(null);
  useEffect(() => {
    if (!profile) return;
    const prev = prevSnacks.current;
    prevSnacks.current = profile.snacks;
    if (prev === null) return;
    const unlocked = ITEMS.find((i) => i.cost > prev && i.cost <= profile.snacks);
    if (unlocked) setTimeout(() => mascot.say(voice('unlocked', { item: unlocked.name }), { mood: 'happy', duration: 6000, kind: 'guide', target: 'wardrobe' }), 1800);
  }, [profile?.snacks]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- greeting (once per load) ----------
  const greeted = useRef(false);
  useEffect(() => {
    if (!profile || firstRun || greeted.current || data.loading) return;
    greeted.current = true;
    setTimeout(() => {
      const today = schedule.today;
      const line =
        today.length && !schedule.active && schedule.next
          ? voice('classToday', { count: today.length, es: today.length === 1 ? '' : 'es', list: today.map((c) => c.subject).join(', ') })
          : voice(greetingKey());
      mascot.say(line, { duration: 6500, kind: 'guide' });
    }, 900);
  }, [profile, firstRun, data.loading, schedule.today.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- contextual tips ----------
  const topicId = activeTopic?.id;
  useEffect(() => {
    if (!activeTopic) return undefined;
    const t = setTimeout(() => {
      const g = mascot.guide;
      const n = countsByTopic[topicId] ?? {};
      if (tab === 'concepts') {
        if (conceptsView === 'cards')
          n.cards ? g('cards-intro', tipFor.cards(), { target: 'cards' }) : g(`cards-empty-${topicId}`, tipFor.cardsEmpty(), { cooldown: 60000, target: 'add-card' });
        else
          n.notes
            ? g('notes-tip', tipFor.notes(), { target: 'notes' })
            : g(`notes-empty-${topicId}`, tipFor.notesEmpty(activeTopic.name), { cooldown: 60000, target: 'new-note' });
      } else if (tab === 'formulas')
        n.formulas ? g('formulas-tip', tipFor.formulas(), { target: 'formulas' }) : g(`formulas-empty-${topicId}`, tipFor.formulasEmpty(), { target: 'add-formula' });
      else if (tab === 'problems')
        n.problems ? g('problems-tip', tipFor.problems(), { target: 'problems' }) : g(`problems-empty-${topicId}`, tipFor.problemsEmpty(), { target: 'add-problem' });
      else if (tab === 'games') {
        if ((n.cards ?? 0) < 3) g(`game-locked-${topicId}-${n.cards}`, tipFor.gameLocked(3 - (n.cards ?? 0)));
        else if (gameMode === 'match') g('match-intro', tipFor.match());
        else if (gameMode === 'gates') g('gates-intro', tipFor.gates());
        else g('game-intro', tipFor.game());
      }
    }, 400);
    return () => clearTimeout(t);
  }, [tab, topicId, gameMode, conceptsView]); // eslint-disable-line react-hooks/exhaustive-deps

  const cardCount = data.topicCards.length;
  const prevCount = useRef({});
  useEffect(() => {
    if (!topicId) return;
    const prev = prevCount.current[topicId];
    prevCount.current[topicId] = cardCount;
    if (prev !== undefined && prev < 3 && cardCount >= 3) setTimeout(() => mascot.guide(`unlocked-${topicId}`, tipFor.unlocked(), { cooldown: 0 }), 2700);
  }, [topicId, cardCount]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- class reminders: T-30 (banner), T-15, T-5, start; in-app + optional browser notification ----------
  const nudged = useRef(new Set());
  useEffect(() => {
    const date = schedule.now.toDateString();
    const fire = (key, text) => {
      if (nudged.current.has(key)) return;
      nudged.current.add(key);
      // short delay so a just-finished action's reaction doesn't overwrite the reminder
      setTimeout(() => mascot.say(text, { duration: 9000, kind: 'guide', target: 'class-banner' }), 1200);
      if (profile?.notify) notify('Blåhaj Study 🦈', text.replace(/[*$]/g, ''), ICON_192);
    };
    const { active, next, nextIn } = schedule;
    if (active) {
      const [h, m] = active.start.split(':').map(Number);
      const since = schedule.now.getHours() * 60 + schedule.now.getMinutes() - (h * 60 + m);
      if (since <= 10) fire(`now-${active.id}-${date}`, tipFor.classNow(active));
    } else if (next) {
      if (nextIn <= 5) fire(`soon5-${next.id}-${date}`, tipFor.classVerySoon(next, nextIn));
      else if (nextIn <= 15) fire(`soon15-${next.id}-${date}`, tipFor.classSoon(next, nextIn, formatTime(next.start)));
      else if (nextIn <= 30) fire(`soon30-${next.id}-${date}`, tipFor.classSoon(next, nextIn, formatTime(next.start)));
    }
  }, [schedule.now, schedule.active?.id, schedule.next?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // every so often, suggest another section and point at it (only when he has nothing else to say)
  const anyModalRef = useRef(false);
  const suggestRef = useRef(null);
  suggestRef.current = () => {
    if (!prefs.tips || mascot.bubble || anyModalRef.current || !activeTopic || tab === 'games' || pomodoro.running) return;
    const n = countsByTopic[activeTopic.id] ?? {};
    const options = [];
    if (tab !== 'formulas' && n.formulas) options.push(['suggest_formulas', 'tab-formulas', { n: n.formulas }]);
    if (tab !== 'problems' && n.problems - n.solved > 0)
      options.push(['suggest_problems', 'tab-problems', { n: n.problems - n.solved, s: n.problems - n.solved === 1 ? '' : 's' }]);
    if (n.cards >= 3) options.push(['suggest_games', 'tab-games', {}]);
    if (tab !== 'concepts' && n.cards - n.mastered > 0) options.push(['suggest_cards', 'tab-concepts', { n: n.cards - n.mastered }]);
    if (tab === 'concepts' && conceptsView === 'cards') options.push(['suggest_notes', 'sub-notes', {}]);
    if (!schedule.classes.length) options.push(['suggest_schedule', 'schedule', {}]);
    options.push(['suggest_timer', 'timer', {}]);
    const [key, target, vars] = options[Math.floor(Math.random() * options.length)];
    mascot.say(voice(key, vars), { kind: 'guide', target, duration: 8000 });
  };
  useEffect(() => {
    const id = setInterval(() => suggestRef.current?.(), 75000);
    return () => clearInterval(id);
  }, []);

  const toggleNotify = async (on) => {
    if (!on) return updateProfile({ notify: false });
    const ok = await requestNotifications();
    updateProfile({ notify: ok });
    mascot.react(null, ok ? 'notifications on~ I’ll ping you before class ♡' : 'your browser said no to notifications~ in-app reminders still work ( ˘ᵕ˘ )', 3500);
  };

  const bannerKey = (schedule.active ?? schedule.next)?.id + schedule.now.toDateString();
  const showBanner = bannerHidden !== bannerKey && (schedule.active || (schedule.next && schedule.nextIn <= 30));
  const classBadge = <ClassBadge schedule={schedule} />;

  // ---------- chat context ----------
  const chatContext = useMemo(
    () => ({
      topics: data.topics,
      flashcards: data.flashcards,
      formulas: data.formulas,
      problems: data.problems,
      notes: data.notes,
      activeTopicId: data.activeTopicId,
      schedule,
      nickname: profile?.nickname,
      program: program?.label,
      snacks: profile?.snacks,
    }),
    [data.topics, data.flashcards, data.formulas, data.problems, data.notes, data.activeTopicId, schedule, profile, program],
  );

  const sharkHome = tab === 'games' && activeTopic ? 'tank' : prefs.roam ? 'roaming' : 'hero';
  anyModalRef.current = anyModal;

  if (data.loading || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <BlahajMascot mood="idle" message="waking up~ ( ˘ᵕ˘ )" />
      </div>
    );
  }

  const sidebarProps = {
    topics: data.topics,
    activeTopicId: data.activeTopicId,
    countsByTopic,
    onSelect: data.setActiveTopicId,
    onCreate: async (name, emoji) => {
      await data.createTopic(name, emoji);
      mascot.react('happy', voice('newCourse', { course: name }));
    },
    onRename: (id, patch) => {
      data.updateTopic(id, patch);
      mascot.react(null, voice('renamedCourse', { course: patch.name }), 2200);
    },
    onDelete: (id) => {
      const name = data.topics.find((t) => t.id === id)?.name;
      data.deleteTopic(id);
      mascot.react(null, voice('deleteCourse', { course: name }));
    },
    subjectPlaceholder: `e.g. ${program?.subjectExample ?? 'Your course name'}`,
    courseSuggestions: program?.courseSuggestions ?? [],
    footerSlot: <SyncIndicator />,
    userSlot: (
      <button type="button" onClick={() => setSettingsOpen(true)} className="flex w-full items-center gap-2.5 rounded-2xl bg-haj-ice px-3 py-2.5 text-left transition hover:bg-haj-mist">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-haj text-sm font-black text-white">
          {profile.nickname ? profile.nickname[0].toUpperCase() : <UserRound size={16} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-extrabold text-haj-ink">{profile.nickname || account.email || 'Set your name'}</span>
          <span className="block truncate text-[11px] font-bold text-haj-muted">
            {account.mode === 'cloud' && profile.nickname ? account.email : program ? `${program.emoji} ${program.label}` : 'Profile & settings'}
          </span>
        </span>
        <Settings size={16} className="text-haj-muted" />
      </button>
    ),
    scheduleSlot: (
      <button type="button" onClick={() => setScheduleOpen(true)} className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-extrabold text-haj-deep transition hover:bg-haj-mist">
        <CalendarDays size={14} className="text-haj" /> Class schedule
        {(schedule.active || (schedule.next && schedule.nextIn <= 30)) && <span className="ml-auto h-2.5 w-2.5 animate-pulse rounded-full bg-haj-coral" aria-label="Class soon" />}
      </button>
    ),
  };

  const gameProps = {
    topic: activeTopic,
    cards: data.topicCards,
    onUpdateTopic: updateTopicWithSnacks,
    react: mascot.react,
    goToCards: () => {
      setTab('concepts');
      setConceptsView('cards');
    },
    active: true,
    mood: mascot.mood,
    bubble: mascot.bubble,
    onDismiss: mascot.dismiss,
    onPet: petShark,
    mode: gameMode,
    onModeChange: setGameMode,
  };

  return (
    <OutfitContext.Provider value={profile.wardrobe}>
      <div className="min-h-screen">
        {/* ---------- modals ---------- */}
        <ProgramPicker
          open={pickerOpen || firstRun}
          firstRun={firstRun}
          currentId={profile.program}
          currentCustom={profile.custom_program}
          currentNickname={profile.nickname}
          hasTopics={data.topics.length > 0}
          onClose={() => setPickerOpen(false)}
          onConfirm={confirmProgram}
        />
        <ImportStudio
          open={!!importView}
          initialView={importView ?? 'cards'}
          onClose={() => setImportView(null)}
          topics={data.topics}
          activeTopicId={data.activeTopicId}
          onSave={async (payload) => {
            const res = await data.importDrafts(payload);
            setTab('concepts');
            setConceptsView(res.cards ? 'cards' : 'notes');
            mascot.react('happy', voice('importDone', { cards: res.cards, notes: res.notes, cs: res.cards === 1 ? '' : 's', ns: res.notes === 1 ? '' : 's' }), 3500);
          }}
        />
        <ScheduleModal
          open={scheduleOpen}
          onClose={() => setScheduleOpen(false)}
          schedule={schedule}
          react={mascot.react}
          classExample={program?.classExample ?? 'Course code and name'}
          notify={!!profile.notify}
          onNotifyChange={toggleNotify}
        />
        <ChatDrawer open={chatOpen} onClose={() => setChatOpen(false)} context={chatContext} nickname={profile.nickname} mood={mascot.mood} onPet={petShark} />
        <WardrobeModal
          open={wardrobeOpen}
          onClose={() => setWardrobeOpen(false)}
          snacks={profile.snacks}
          unlocked={profile.unlocked_items}
          wardrobe={profile.wardrobe}
          onPet={petShark}
          onChange={(w) => {
            updateProfile({ wardrobe: w });
            mascot.react('happy', voice('outfit'), 2400);
          }}
        />
        <SettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          profile={profile}
          program={program}
          prefs={prefs}
          account={account}
          canUploadLocal={canUploadLocal}
          onUploadLocal={uploadLocal}
          onProfileChange={(patch) => {
            updateProfile(patch);
            if ('nickname' in patch) {
              setVoiceName(patch.nickname);
              if (patch.nickname) mascot.react('happy', `nice to meet you, ${patch.nickname}~ ♡`, 3000);
            }
          }}
          onPrefChange={setPref}
          onOpenProgram={() => {
            setSettingsOpen(false);
            setPickerOpen(true);
          }}
          onOpenWardrobe={() => {
            setSettingsOpen(false);
            setWardrobeOpen(true);
          }}
          onToggleNotify={toggleNotify}
          installPrompt={installPrompt}
        />

        <Sidebar open={drawerOpen} onClose={() => setDrawerOpen(false)} {...sidebarProps} />

        {prefs.roam && (
          <RoamingBlahaj
            mood={mascot.mood}
            bubble={mascot.bubble}
            onDismiss={mascot.dismiss}
            onPet={petShark}
            onPeekPop={() => mascot.react('happy', voice('peekPop'), 5200)}
            badge={classBadge}
            hidden={sharkHome !== 'roaming' || drawerOpen || anyModal || firstRun}
            contextKey={`${tab}-${conceptsView}-${activeTopic?.id}`}
          />
        )}

        <div className="lg:pl-72">
          {/* mobile top bar */}
          <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-haj-line bg-white/90 px-3 py-2.5 backdrop-blur lg:hidden">
            <button type="button" className="icon-btn" onClick={() => setDrawerOpen(true)} aria-label="Open courses menu">
              <Menu size={20} />
            </button>
            <Brand compact />
            <div className="ml-auto flex items-center gap-1">
              <SyncIndicator compact className="mr-1" />
              <button type="button" className="icon-btn" onClick={() => setChatOpen(true)} aria-label="Chat with Blåhaj">
                <MessageCircle size={19} />
              </button>
              <button type="button" onClick={() => setSettingsOpen(true)} className="flex h-9 w-9 items-center justify-center rounded-full bg-haj text-sm font-black text-white" aria-label="Profile and settings">
                {profile.nickname ? profile.nickname[0].toUpperCase() : <UserRound size={16} />}
              </button>
            </div>
          </header>

          <main className={cx('mx-auto max-w-6xl space-y-5 overflow-x-clip px-4 py-5 sm:px-6 sm:py-7', sharkHome === 'roaming' && 'pb-28 sm:pb-32')}>
            {data.error && (
              <div className="flex animate-pop-in items-center gap-2 rounded-2xl bg-haj-coral/15 px-4 py-3 text-sm font-bold text-haj-coral-deep">
                <AlertCircle size={16} className="shrink-0" /> {data.error?.message || 'Something went wrong saving your data. Your latest change may not be stored.'}
                <button type="button" className="icon-btn ml-auto h-7 w-7" onClick={data.clearError} aria-label="Dismiss">
                  <X size={14} />
                </button>
              </div>
            )}

            {showBanner && (
              <ClassBanner schedule={schedule} nickname={profile.nickname} onOpen={() => setScheduleOpen(true)} onDismiss={() => setBannerHidden(bannerKey)} />
            )}

            {/* hero */}
            <section className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto]">
              <div className="card relative min-w-0 overflow-hidden p-4 sm:p-5">
                <div className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-haj-mist" />
                <div className="pointer-events-none absolute -bottom-12 right-24 h-24 w-24 rounded-full bg-haj-coral/10" />
                <div className="relative">
                  <div className="flex items-start justify-between gap-2">
                    <p className="pt-1 text-[11px] font-extrabold uppercase tracking-widest text-haj-muted">
                      {profile.nickname ? `Hi ${profile.nickname} · ` : ''}
                      {activeTopic ? 'Course' : 'Welcome'}
                    </p>
                    <div className="flex shrink-0 gap-1.5">
                      <button
                        type="button"
                        className="btn-soft !h-8 !px-2.5 !py-0 text-[11px]"
                        onClick={() => {
                          setPref('roam', !prefs.roam);
                          mascot.react(null, prefs.roam ? 'parking here~ zero distractions ♡' : 'wheee~ off I swim! 🌊', 2200);
                        }}
                        aria-pressed={prefs.roam}
                        title={prefs.roam ? 'Dock Blåhaj (stay in this card)' : 'Let Blåhaj roam'}
                      >
                        {prefs.roam ? <Anchor size={14} className="text-haj" /> : <Waves size={14} className="text-haj" />}
                        <span className="hidden sm:inline">{prefs.roam ? 'Dock' : 'Roam'}</span>
                      </button>
                      <button type="button" className="btn-soft !h-8 !px-2.5 !py-0 text-[11px]" onClick={() => setWardrobeOpen(true)} aria-label="Wardrobe" data-guide="wardrobe">
                        <Shirt size={14} className="text-haj-coral-deep" /> <span className="hidden sm:inline">Wardrobe</span>
                      </button>
                      <button type="button" className="btn-primary !h-8 !px-2.5 !py-0 text-[11px]" onClick={() => setChatOpen(true)}>
                        <MessageCircle size={14} /> Chat
                      </button>
                    </div>
                  </div>
                  <h1 className="flex items-center gap-2 truncate text-2xl font-black tracking-tight text-haj-deep sm:text-3xl">
                    {activeTopic ? (
                      <>
                        <span>{activeTopic.emoji}</span>
                        <span className="truncate">{activeTopic.name}</span>
                      </>
                    ) : (
                      'Blåhaj Study'
                    )}
                  </h1>
                  {counts && (
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-haj-muted">
                      {counts.cards} cards · {counts.mastered} mastered · {counts.formulas} formulas · {counts.solved}/{counts.problems} solved
                      {sharkHome !== 'roaming' && classBadge}
                    </p>
                  )}
                  {sharkHome === 'hero' ? (
                    <BlahajMascot
                      mood={mascot.mood}
                      message={mascot.bubble?.text ?? mascot.idleMessage}
                      kind={mascot.bubble?.kind}
                      target={mascot.bubble?.target}
                      onDismiss={mascot.bubble?.kind === 'guide' ? mascot.dismiss : undefined}
                      onPet={petShark}
                      size="w-32 sm:w-44"
                      compact
                      className="mt-3"
                    />
                  ) : (
                    <p className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-haj-ice px-3 py-2 text-xs font-bold text-haj-muted">
                      {sharkHome === 'tank' ? <Gamepad2 size={14} /> : <Waves size={14} />}
                      {sharkHome === 'tank' ? 'Blåhaj is in the game tank~' : 'Blåhaj is out for a swim~'}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex min-w-0 flex-col gap-3 md:w-[21rem]">
                <PomodoroWidget pomodoro={pomodoro} className="min-w-0 flex-1" />
                <TodayCard schedule={schedule} onOpen={() => setScheduleOpen(true)} />
              </div>
            </section>

            {activeTopic ? (
              <>
                <nav className="grid grid-cols-4 gap-1 rounded-3xl bg-white p-1.5 shadow-soft ring-1 ring-haj-line" role="tablist" aria-label="Course sections">
                  {TABS.map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={tab === id}
                      onClick={() => setTab(id)}
                      data-guide={`tab-${id}`}
                      className={cx(
                        'flex flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-2 text-[11px] font-extrabold transition duration-200 sm:flex-row sm:gap-2 sm:py-2.5 sm:text-sm',
                        tab === id ? 'bg-haj text-white shadow-soft' : 'text-haj-muted hover:bg-haj-mist hover:text-haj-deep',
                      )}
                    >
                      <Icon size={17} />
                      {label}
                    </button>
                  ))}
                </nav>

                <div role="tabpanel">
                  {tab === 'concepts' && (
                    <ConceptsTab
                      key={activeTopic.id}
                      view={conceptsView}
                      onViewChange={setConceptsView}
                      cardsProps={{
                        topic: activeTopic,
                        cards: data.topicCards,
                        onCreate: data.createFlashcard,
                        onUpdate: data.updateFlashcard,
                        onDelete: data.deleteFlashcard,
                        react: mascot.react,
                        active: true,
                        placeholder: program?.placeholder,
                        onImport: () => setImportView('cards'),
                      }}
                      notesProps={{
                        topic: activeTopic,
                        notes: data.topicNotes,
                        onCreate: data.createNote,
                        onUpdate: data.updateNote,
                        onDelete: data.deleteNote,
                        react: mascot.react,
                        onImport: () => setImportView('notes'),
                      }}
                    />
                  )}
                  {tab === 'formulas' && (
                    <FormulaVault
                      key={activeTopic.id}
                      topic={activeTopic}
                      formulas={data.topicFormulas}
                      onCreate={data.createFormula}
                      onUpdate={data.updateFormula}
                      onDelete={data.deleteFormula}
                      react={mascot.react}
                    />
                  )}
                  {tab === 'problems' && (
                    <ProblemsTab
                      key={activeTopic.id}
                      topic={activeTopic}
                      problems={data.topicProblems}
                      onCreate={data.createProblem}
                      onUpdate={data.updateProblem}
                      onDelete={data.deleteProblem}
                      react={mascot.react}
                    />
                  )}
                  {tab === 'games' && <GameTab {...gameProps} />}
                </div>
              </>
            ) : (
              <div className="card flex flex-col items-center gap-3 p-10 text-center">
                <p className="text-lg font-black text-haj-deep">Create your first course</p>
                <p className="max-w-sm text-sm text-haj-muted">Each course keeps its own concepts, formulas, and practice problems.</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {program?.courses?.length > 0 && (
                    <button type="button" className="btn-coral" onClick={() => confirmProgram({ programId: program.id, customLabel: profile.custom_program, addDeck: true })}>
                      {program.emoji} Add {program.label} starter courses
                    </button>
                  )}
                  <button type="button" className="btn-primary" onClick={() => sidebarProps.onCreate(program?.courseSuggestions?.[0] ?? 'My First Course', program?.emoji ?? '📘')}>
                    <Plus size={16} /> Blank course
                  </button>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </OutfitContext.Provider>
  );
}
