import test from 'node:test';
import assert from 'node:assert/strict';
import term3Raw from '../data/term3Timeline.json';
import { getPrintStoryForUnit } from '../data/printStories';
import { PRINT_RELATION_PRESETS, resolvePresetUnits } from '../data/printRelations';
import type { HistoricalDatabase } from '../types/timeline';
import { extractAvailableUnits } from './timelineParser';
import { generateMasteryQuiz } from './masteryQuizEngine';

const term3Db = term3Raw as HistoricalDatabase;

test('term3Timeline covers all 15 exam prints (20〜34) with full story, cause/consequence, and importance calibration', () => {
  const units = extractAvailableUnits(term3Db.events);
  assert.equal(units.length, 15, `Expected 15 prints, got ${units.length}`);

  const unitNumbers = units.map((u) => u.match(/^(\d+)\./)?.[1]);
  assert.deepEqual(unitNumbers, [
    '20',
    '21',
    '22',
    '23',
    '24',
    '25',
    '26',
    '27',
    '28',
    '29',
    '30',
    '31',
    '32',
    '33',
    '34',
  ]);

  const idSet = new Set(term3Db.events.map((e) => e.id));
  for (const ev of term3Db.events) {
    assert.ok(ev.causes.length > 0, `Event ${ev.id} missing causes`);
    assert.ok(ev.consequences.length > 0, `Event ${ev.id} missing consequences`);
    for (const rel of ev.related_events) {
      assert.ok(idSet.has(rel), `Event ${ev.id} has broken related_events ${rel}`);
    }
  }

  for (const unit of units) {
    const story = getPrintStoryForUnit(unit);
    assert.ok(story, `Missing 30-second print story for ${unit}`);
    assert.ok(story!.headline.length > 5);
    assert.ok(story!.mustKnowTerms.length >= 2);
  }

  // Every print appears in at least one curated PC multi-print preset
  const coveredByPreset = new Set<string>();
  for (const preset of PRINT_RELATION_PRESETS) {
    for (const u of resolvePresetUnits(preset, units)) {
      coveredByPreset.add(u);
    }
  }
  assert.equal(coveredByPreset.size, 15, 'All 15 prints should be covered by PC board presets');

  const coreEvents = term3Db.events.filter((e) => e.importance === 3);
  assert.ok(
    coreEvents.length >= 20 && coreEvents.length <= 28,
    `Expected calibrated ★3 anchor count (20-28), got ${coreEvents.length}`
  );
});

test('generateMasteryQuiz produces valid chronology, causality, contemporaneous, and mixed quizzes', () => {
  for (const mode of [
    'mixed',
    'chronology',
    'causality',
    'contemporaneous',
  ] as const) {
    const questions = generateMasteryQuiz({
      allEvents: term3Db.events,
      scope: 'all',
      mode,
      count: 6,
    });
    assert.ok(
      questions.length >= 4,
      `Expected at least 4 questions for mode=${mode}, got ${questions.length}`
    );

    for (const q of questions) {
      assert.ok(q.prompt.length > 0);
      assert.ok(q.explanation.length > 0);
      if (q.kind === 'chronology') {
        assert.equal(q.items.length, 4);
        assert.equal(q.correctOrderIds.length, 4);
        const years = q.correctOrderIds.map(
          (id) => q.items.find((it) => it.eventId === id)!.sortYear
        );
        for (let i = 1; i < years.length; i++) {
          assert.ok(
            years[i] > years[i - 1],
            `Chronology years not strictly increasing: ${years}`
          );
        }
      } else {
        assert.ok(q.targetEventId);
        assert.equal(q.choices.length, 4);
        assert.ok(q.choices.some((c) => c.id === q.correctChoiceId));
      }
    }
  }
});
