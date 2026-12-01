// One-tap upload of on-device study data (from before signing in) into the cloud account.
import { localStorageAdapter as local } from '../services/storage/localStorageAdapter';

export async function migrateLocalToCloud(cloud) {
  const [topics, notes, cards, formulas, problems, classes, image] = await Promise.all([
    local.listTopics(),
    local.listNotes(),
    local.listFlashcards(),
    local.listFormulas(),
    local.listProblems(),
    local.listClasses(),
    local.getScheduleImage(),
  ]);
  const ids = new Map();
  for (const t of topics) {
    const created = await cloud.createTopic({ name: t.name, emoji: t.emoji });
    const { fish_fed, best_streak, gate_best_streak, match_best_ms } = t;
    await cloud.updateTopic(created.id, { fish_fed, best_streak, gate_best_streak, match_best_ms });
    ids.set(t.id, created.id);
  }
  const mapped = (list) => list.filter((x) => ids.has(x.topic_id)).map((x) => ({ ...x, topic_id: ids.get(x.topic_id) }));
  for (const n of mapped(notes)) await cloud.createNote(n);
  const newCards = await cloud.createFlashcards(mapped(cards));
  // carry over mastered / starred flags
  const flagged = mapped(cards);
  for (let i = 0; i < newCards.length; i++) {
    const { mastered, pinned } = flagged[i];
    if (mastered || pinned) await cloud.updateFlashcard(newCards[i].id, { mastered: !!mastered, pinned: !!pinned });
  }
  await cloud.createFormulas(mapped(formulas));
  await cloud.createProblems(mapped(problems));
  if (classes.length) await cloud.createClasses(classes);
  if (image) await cloud.setScheduleImage(image);
  return { courses: topics.length, items: notes.length + cards.length + formulas.length + problems.length, classes: classes.length };
}
