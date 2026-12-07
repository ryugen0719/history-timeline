import assert from 'node:assert/strict';
import test from 'node:test';
import { SAMPLE_DATASETS } from '../data/sampleDatasets';
import {
  buildStepEventId,
  decomposeEventsToStepEvents,
  findSameFlowSiblingIds,
  getCanonicalEventId,
  mapSelectionAcrossGranularity,
  parseStepEventId,
} from './stepDecomposition';
import { filterEvents, getEventSortValue } from './timelineParser';

test('decomposeEventsToStepEvents expands all 55 flows into 196 exact-date chronological step cards', () => {
  const flows = SAMPLE_DATASETS[0].data.events;
  const steps = decomposeEventsToStepEvents(flows);

  assert.equal(flows.length, 55);
  assert.equal(steps.length, 196);

  // Every step carries valid step_meta and chronological order is non-decreasing
  let prevSort = Number.NEGATIVE_INFINITY;
  for (const stepEv of steps) {
    assert.ok(stepEv.step_meta, `missing step_meta on ${stepEv.id}`);
    assert.ok(
      stepEv.step_meta.stepIndex >= 0 &&
        stepEv.step_meta.stepIndex < stepEv.step_meta.stepTotal
    );
    const { sortValue } = getEventSortValue(stepEv);
    assert.ok(
      sortValue >= prevSort,
      `out of order: ${stepEv.date} (${sortValue}) < ${prevSort}`
    );
    prevSort = sortValue;
  }

  // Every parent flow's steps preserve their causal stepIndex order (zero intra-year inversions)
  for (const flow of flows) {
    const flowCards = steps.filter(
      (s) => s.step_meta?.parentEventId === flow.id
    );
    for (let i = 1; i < flowCards.length; i++) {
      assert.ok(
        flowCards[i].step_meta!.stepIndex >
          flowCards[i - 1].step_meta!.stepIndex,
        `step inversion in ${flow.id}: ${flowCards[i - 1].date} -> ${flowCards[i].date}`
      );
    }
  }

  // Spot-check: 1875 樺太・千島交換条約 (C002 step 3/4) sits in 1875 right next to 1875 江華島事件
  const karafuto = steps.find(
    (s) => s.step_meta?.parentEventId === 'C002' && s.title.includes('樺太・千島交換条約')
  );
  assert.ok(karafuto);
  assert.equal(karafuto.date, '1875');
  assert.equal(karafuto.step_meta?.stepIndex, 2);
  assert.equal(karafuto.step_meta?.stepTotal, 4);

  const siblings = findSameFlowSiblingIds(karafuto, steps);
  assert.equal(siblings.size, 3);
  assert.ok(siblings.has(buildStepEventId('C002', 0)));
  assert.ok(siblings.has(buildStepEventId('C002', 1)));
  assert.ok(siblings.has(buildStepEventId('C002', 3)));
  assert.ok(!siblings.has(karafuto.id));
});

test('step ID helpers and granularity selection mapping work symmetrically', () => {
  const flows = SAMPLE_DATASETS[0].data.events;
  const stepId = buildStepEventId('C002', 2);
  assert.deepEqual(parseStepEventId(stepId), {
    parentEventId: 'C002',
    stepIndex: 2,
  });
  assert.equal(getCanonicalEventId(stepId), 'C002');
  assert.equal(getCanonicalEventId('C002'), 'C002');

  assert.equal(mapSelectionAcrossGranularity(null, 'steps', flows), null);
  assert.equal(
    mapSelectionAcrossGranularity('C002', 'steps', flows),
    'C002::step-0'
  );
  assert.equal(
    mapSelectionAcrossGranularity('C002::step-2', 'flows', flows),
    'C002'
  );
});

test('filterEvents matches specific decomposed step cards accurately on search', () => {
  const flows = SAMPLE_DATASETS[0].data.events;
  const steps = decomposeEventsToStepEvents(flows);

  const matched = filterEvents(
    steps,
    {
      search: '樺太・千島交換条約',
      category: 'all',
      unit: 'all',
      importance: 'all',
      certainty: 'all',
      place: 'all',
      color: 'all',
      sortOrder: 'asc',
    },
    {}
  );

  // Should match the specific 1875 step card (and any step whose own text mentions it), NOT unrelated steps in C002
  assert.ok(matched.some((e) => e.id === 'C002::step-2'));
  assert.ok(
    !matched.some((e) => e.id === 'C002::step-1'),
    'Step 2 (開拓使の設置) should not falsely match a search specifically for 樺太・千島交換条約'
  );
});
