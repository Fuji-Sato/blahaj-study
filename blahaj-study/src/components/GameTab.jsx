import { useState } from 'react';
import { Brain, DoorOpen, Fish, Layers } from 'lucide-react';
import { PlushBlahaj, SpeechBubble } from './BlahajMascot';
import FeedTheShark from './FeedTheShark';
import MemoryMatch from './MemoryMatch';
import SharkGateSwim from './SharkGateSwim';
import { cx } from '../utils/helpers';

export const MIN_GAME_CARDS = 3;

const MODES = [
  { id: 'feed', label: 'Feed the Shark', short: 'Feed', hint: 'Multiple choice', icon: Fish },
  { id: 'match', label: 'Memory Match', short: 'Match', hint: 'Pair terms ↔ definitions', icon: Brain },
  { id: 'gates', label: 'Gate Swim', short: 'Gates', hint: 'Swim to the right gate', icon: DoorOpen },
];

/** Game tab: locked state + mode switch between the two review games. */
export default function GameTab(props) {
  const { topic, cards, goToCards, mood, bubble, onDismiss, onPet, mode, onModeChange } = props;
  const playable = cards.length >= MIN_GAME_CARDS;

  if (!playable) {
    return (
      <div className="card flex flex-col items-center gap-4 p-8 text-center sm:p-12">
        {bubble && (
          <SpeechBubble text={bubble.text} kind={bubble.kind} onDismiss={onDismiss} tail="bottom-left" compact className="max-w-xs text-left" />
        )}
        <PlushBlahaj mood={mood === 'happy' || mood === 'proud' ? mood : 'sleepy'} onPet={onPet} className="w-44" />
        <div>
          <p className="text-lg font-black text-haj-deep">my tummy is empty… (｡•́︿•̀｡)</p>
          <p className="mt-1 text-sm text-haj-muted">
            Add at least <b>{MIN_GAME_CARDS}</b> flashcards to <b>{topic.name}</b> to unlock the games.
            {cards.length > 0 && ` (${MIN_GAME_CARDS - cards.length} more to go!)`}
          </p>
        </div>
        <div className="flex gap-1.5" aria-hidden="true">
          {Array.from({ length: MIN_GAME_CARDS }).map((_, i) => (
            <span key={i} className={cx('h-2.5 w-8 rounded-full', i < cards.length ? 'bg-haj-coral' : 'bg-haj-mist')} />
          ))}
        </div>
        <button type="button" className="btn-primary" onClick={goToCards}>
          <Layers size={16} /> Add flashcards
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1 rounded-3xl bg-white p-1.5 shadow-soft ring-1 ring-haj-line" role="tablist" aria-label="Game mode">
        {MODES.map(({ id, label, short, hint, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mode === id}
            onClick={() => onModeChange(id)}
            className={cx(
              'flex items-center justify-center gap-2 rounded-2xl px-2 py-2 text-left transition',
              mode === id ? 'bg-haj-coral text-white shadow-soft' : 'text-haj-muted hover:bg-haj-mist hover:text-haj-deep',
            )}
          >
            <Icon size={18} className="shrink-0" />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-extrabold">
                <span className="sm:hidden">{short}</span>
                <span className="hidden sm:inline">{label}</span>
              </span>
              <span className={cx('hidden text-[11px] font-bold sm:block', mode === id ? 'text-white/80' : 'text-haj-muted')}>{hint}</span>
            </span>
          </button>
        ))}
      </div>

      {mode === 'match' ? (
        <MemoryMatch key={topic.id} {...props} />
      ) : mode === 'gates' ? (
        <SharkGateSwim {...props} />
      ) : (
        <FeedTheShark {...props} />
      )}
    </div>
  );
}
