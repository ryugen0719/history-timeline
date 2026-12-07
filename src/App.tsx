import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUp, Eye, EyeOff, X } from 'lucide-react';
import { ColorEditModal } from './components/ColorEditModal';
import { EventDetailPanel } from './components/EventDetailPanel';
import {
  EventImageLightbox,
  EventImageModal,
} from './components/EventImageModal';
import { ExamMasteryCenter } from './components/ExamMasteryCenter';
import { ExamTrickyFocusPanel } from './components/ExamTrickyFocusPanel';
import {
  FilterToolbar,
  type PrintUnitSummary,
} from './components/FilterToolbar';
import { FlashcardWorkspace } from './components/flashcards/FlashcardWorkspace';
import { Header } from './components/Header';
import { ImportModal } from './components/ImportModal';
import { PeopleDirectoryView } from './components/PeopleDirectoryView';
import { PersonPhotoModal } from './components/PersonPhotoModal';
import { PlaceTimelineView } from './components/PlaceTimelineView';
import { PrintBoardView } from './components/PrintBoardView';
import { TimelineView } from './components/TimelineView';
import type { ExamTrickyTopic } from './data/examTrickyTopics';
import {
  PRINT_RELATION_PRESETS,
  resolvePresetUnits,
} from './data/printRelations';
import {
  DEFAULT_TIMELINE_VERSION,
  resolveInitialTimelineState,
  SAMPLE_DATASETS,
} from './data/sampleDatasets';
import {
  COLOR_PALETTE,
  DEFAULT_COLOR_LABELS,
  IMPORTANCE_COLOR_LABELS,
  LEGACY_DEFAULT_COLOR_LABELS,
  STUDY_COLOR_LABELS,
  type AssignedColorId,
  type ColorId,
  type ColorLabelsMap,
  type EventCategory,
  type EventColorsMap,
  type EventImageItem,
  type EventImagesMap,
  type HistoricalDatabase,
  type PersonProfile,
  type PersonProfilesMap,
  type TimelineFilters,
  type TimelineGranularity,
  type TimelineGroupMode,
  type TimelineScope,
  type ViewMode,
} from './types/timeline';
import type { Flashcard } from './types/flashcards';
import {
  addEventImage,
  removeEventImage,
  updateEventImage,
} from './utils/eventImages';
import {
  findMatchingTimelineEvent,
  STORAGE_KEY_QUIZ_HISTORY,
  STORAGE_KEY_REVIEWED_UNITS,
  type QuizSessionRecord,
} from './utils/flashcardTimelineMatch';
import {
  buildStepEventId,
  decomposeEventsToStepEvents,
  getCanonicalEventId,
  mapSelectionAcrossGranularity,
  parseStepEventId,
} from './utils/stepDecomposition';
import {
  autoAssignColorsByCategory,
  autoAssignColorsByImportance,
  countEventsByColor,
  extractAvailableUnits,
  extractEventUnit,
  extractPeopleDirectory,
  filterEvents,
  mergeHistoricalDatabases,
  sortEventsChronologically,
  toggleSelectedEventId,
} from './utils/timelineParser';
import {
  fetchWikipediaPortraitsBatch,
  mergeWikipediaPortraits,
} from './utils/wikipediaPortrait';

const STORAGE_KEY_DB = 'history_timeline_archive_db_v1';
const STORAGE_KEY_TITLE = 'history_timeline_archive_title_v1';
const STORAGE_KEY_PEOPLE = 'history_timeline_archive_people_v1';
const STORAGE_KEY_COLORS = 'history_timeline_archive_colors_v1';
const STORAGE_KEY_COLOR_LABELS = 'history_timeline_archive_color_labels_v1';
const STORAGE_KEY_WIKI_CHECKED = 'history_timeline_archive_wiki_checked_v1';
const STORAGE_KEY_EVENT_IMAGES = 'history_timeline_archive_event_images_v1';
const STORAGE_KEY_DEFAULT_VERSION =
  'history_timeline_archive_default_version_v1';
const STORAGE_KEY_ACTIVE_UNIT = 'history_timeline_archive_active_unit_v1';
const STORAGE_KEY_TIMELINE_SCOPE = 'chrononote_timeline_scope_v2';
const STORAGE_KEY_GRANULARITY = 'chrononote_timeline_granularity_v1';

const DEFAULT_FILTERS: TimelineFilters = {
  search: '',
  category: 'all',
  unit: 'all',
  importance: 'all',
  certainty: 'all',
  place: 'all',
  color: 'all',
  sortOrder: 'asc',
};

const ALL_CATEGORIES: EventCategory[] = [
  'politics',
  'diplomacy',
  'economy',
  'military',
  'society',
  'culture',
  'religion',
  'science',
];

function loadInitialState() {
  try {
    return resolveInitialTimelineState({
      savedJson: localStorage.getItem(STORAGE_KEY_DB),
      savedTitle: localStorage.getItem(STORAGE_KEY_TITLE),
      savedDefaultVersion: localStorage.getItem(STORAGE_KEY_DEFAULT_VERSION),
    });
  } catch {
    return {
      db: SAMPLE_DATASETS[0].data,
      title: SAMPLE_DATASETS[0].name,
      migratedFromLegacyDefault: false,
    };
  }
}

function loadJsonFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const initial = useMemo(() => loadInitialState(), []);
  const [database, setDatabase] = useState<HistoricalDatabase>(initial.db);
  const [datasetTitle, setDatasetTitle] = useState<string>(initial.title);
  const [activeView, setActiveView] = useState<ViewMode>('timeline');
  const [timelineScope, setTimelineScope] = useState<TimelineScope>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TIMELINE_SCOPE);
      if (saved === 'all' || saved === 'print' || saved === 'compare') {
        return saved;
      }
    } catch {
      // Ignore storage read errors
    }
    return 'all';
  });
  const [timelineGranularity, setTimelineGranularity] =
    useState<TimelineGranularity>(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY_GRANULARITY);
        if (saved === 'steps' || saved === 'flows') {
          return saved;
        }
      } catch {
        // Ignore storage read errors
      }
      return 'steps';
    });
  const [groupMode, setGroupMode] = useState<TimelineGroupMode>('era');
  const [selectedPrintUnit, setSelectedPrintUnit] = useState<string>(() => {
    const units = extractAvailableUnits(initial.db.events);
    if (units.length === 0) return '';
    try {
      const savedUnit = localStorage.getItem(STORAGE_KEY_ACTIVE_UNIT);
      if (savedUnit && units.includes(savedUnit)) {
        return savedUnit;
      }
    } catch {
      // Ignore storage read errors
    }
    return units[0];
  });
  const [filters, setFilters] = useState<TimelineFilters>(DEFAULT_FILTERS);
  const [redSheetMode, setRedSheetMode] = useState(false);
  const [cramMode, setCramMode] = useState(false);
  const [expandAllFlows, setExpandAllFlows] = useState(false);
  const [boardUnits, setBoardUnits] = useState<string[]>(() => {
    const units = extractAvailableUnits(initial.db.events);
    if (units.length === 0) return [];
    const defaultPreset = resolvePresetUnits(PRINT_RELATION_PRESETS[0], units);
    return defaultPreset.length >= 2 ? defaultPreset : units.slice(0, 3);
  });
  const [isBoardDetailOpen, setIsBoardDetailOpen] = useState(false);
  const [revealedTermKeys, setRevealedTermKeys] = useState<Set<string>>(
    () => new Set()
  );
  const [activeTrickyTopic, setActiveTrickyTopic] =
    useState<ExamTrickyTopic | null>(null);
  const [isTrickyModalOpen, setIsTrickyModalOpen] = useState(false);
  const [pendingFlashcardUnit, setPendingFlashcardUnit] = useState<{
    unit: string;
    nonce: number;
  } | null>(null);
  const [reviewedUnits, setReviewedUnits] = useState<Set<string>>(() => {
    const saved = loadJsonFromStorage<string[]>(STORAGE_KEY_REVIEWED_UNITS, []);
    return new Set(Array.isArray(saved) ? saved : []);
  });
  const [quizHistory, setQuizHistory] = useState<QuizSessionRecord[]>(() => {
    const saved = loadJsonFromStorage<QuizSessionRecord[]>(
      STORAGE_KEY_QUIZ_HISTORY,
      []
    );
    return Array.isArray(saved) ? saved : [];
  });
  const [returnBanner, setReturnBanner] = useState<{
    from: 'flashcards' | 'mastery';
    label: string;
    contextNote?: string;
  } | null>(null);
  const [showMobileQuickDock, setShowMobileQuickDock] = useState(false);

  const [personProfiles, setPersonProfiles] = useState<PersonProfilesMap>(() =>
    loadJsonFromStorage<PersonProfilesMap>(STORAGE_KEY_PEOPLE, {})
  );
  const [eventColors, setEventColors] = useState<EventColorsMap>(() =>
    initial.migratedFromLegacyDefault
      ? {}
      : loadJsonFromStorage<EventColorsMap>(STORAGE_KEY_COLORS, {})
  );
  const [eventImages, setEventImages] = useState<EventImagesMap>(() =>
    loadJsonFromStorage<EventImagesMap>(STORAGE_KEY_EVENT_IMAGES, {})
  );
  const [colorLabels, setColorLabels] = useState<ColorLabelsMap>(() => {
    const saved = loadJsonFromStorage<Partial<ColorLabelsMap>>(
      STORAGE_KEY_COLOR_LABELS,
      {}
    );
    const merged: ColorLabelsMap = { ...DEFAULT_COLOR_LABELS };
    for (const def of COLOR_PALETTE) {
      const val = saved[def.id];
      if (val && val !== LEGACY_DEFAULT_COLOR_LABELS[def.id]) {
        merged[def.id] = val;
      }
    }
    return merged;
  });

  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [isMobileDetailOpen, setIsMobileDetailOpen] = useState(false);
  const [isPlacesDetailOpen, setIsPlacesDetailOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isColorEditOpen, setIsColorEditOpen] = useState(false);
  const [editingPersonName, setEditingPersonName] = useState<string | null>(
    null
  );
  const [imageModalTarget, setImageModalTarget] = useState<{
    eventId: string;
    image: EventImageItem | null;
  } | null>(null);
  const [lightboxPreview, setLightboxPreview] = useState<{
    eventTitle: string;
    image: EventImageItem;
  } | null>(null);
  const [isFetchingWiki, setIsFetchingWiki] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setShowMobileQuickDock(window.scrollY > 220);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedEventId(null);
    setIsMobileDetailOpen(false);
    setIsPlacesDetailOpen(false);
    setIsBoardDetailOpen(false);
  }, []);

  const scrollCardIntoView = useCallback((eventId: string) => {
    window.requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(
        `[data-event-id="${CSS.escape(eventId)}"]`
      );
      el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }, []);

  const wikiCheckedRef = useRef<Set<string>>(
    new Set(loadJsonFromStorage<string[]>(STORAGE_KEY_WIKI_CHECKED, []))
  );
  const personProfilesRef = useRef<PersonProfilesMap>(personProfiles);
  personProfilesRef.current = personProfiles;

  // Persist dataset & user customizations
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DB, JSON.stringify(database));
      localStorage.setItem(STORAGE_KEY_TITLE, datasetTitle);
      localStorage.setItem(
        STORAGE_KEY_DEFAULT_VERSION,
        DEFAULT_TIMELINE_VERSION
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [database, datasetTitle]);

  useEffect(() => {
    try {
      if (selectedPrintUnit) {
        localStorage.setItem(STORAGE_KEY_ACTIVE_UNIT, selectedPrintUnit);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [selectedPrintUnit]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_TIMELINE_SCOPE, timelineScope);
    } catch {
      // Ignore storage quota errors
    }
  }, [timelineScope]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_GRANULARITY, timelineGranularity);
    } catch {
      // Ignore storage quota errors
    }
  }, [timelineGranularity]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PEOPLE, JSON.stringify(personProfiles));
    } catch {
      // Ignore storage quota errors
    }
  }, [personProfiles]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_COLORS, JSON.stringify(eventColors));
    } catch {
      // Ignore storage quota errors
    }
  }, [eventColors]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY_EVENT_IMAGES,
        JSON.stringify(eventImages)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [eventImages]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY_COLOR_LABELS,
        JSON.stringify(colorLabels)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [colorLabels]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY_REVIEWED_UNITS,
        JSON.stringify(Array.from(reviewedUnits))
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [reviewedUnits]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY_QUIZ_HISTORY,
        JSON.stringify(quizHistory)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [quizHistory]);

  const runWikipediaFetch = useCallback(async (targetNames: string[]) => {
    if (targetNames.length === 0) return;
    setIsFetchingWiki(true);
    try {
      const { portraits, completed } = await fetchWikipediaPortraitsBatch(
        targetNames
      );
      if (completed) {
        for (const name of targetNames) {
          wikiCheckedRef.current.add(name);
        }
        try {
          localStorage.setItem(
            STORAGE_KEY_WIKI_CHECKED,
            JSON.stringify(Array.from(wikiCheckedRef.current))
          );
        } catch {
          // Ignore storage quota errors
        }
      }
      if (Object.keys(portraits).length > 0) {
        setPersonProfiles((prev) => mergeWikipediaPortraits(prev, portraits));
      }
    } finally {
      setIsFetchingWiki(false);
    }
  }, []);

  useEffect(() => {
    const people = extractPeopleDirectory(database.events);
    const missingUnchecked = people
      .map((p) => p.name)
      .filter(
        (name) =>
          !personProfilesRef.current[name]?.photoUrl &&
          !wikiCheckedRef.current.has(name)
      );

    if (missingUnchecked.length > 0) {
      void runWikipediaFetch(missingUnchecked);
    }
  }, [database.events, runWikipediaFetch]);

  const handleFetchMissingWikiPortraits = () => {
    const people = extractPeopleDirectory(database.events);
    const missing = people
      .map((p) => p.name)
      .filter((name) => !personProfiles[name]?.photoUrl);
    if (missing.length > 0) {
      void runWikipediaFetch(missing);
    }
  };

  const effectiveFilters = useMemo<TimelineFilters>(() => {
    const isSearching = filters.search.trim() !== '';
    const usePrintUnit =
      !isSearching &&
      !activeTrickyTopic &&
      timelineScope === 'print' &&
      selectedPrintUnit !== '';
    return {
      ...filters,
      unit: usePrintUnit ? selectedPrintUnit : 'all',
      importance: cramMode ? 3 : filters.importance,
    };
  }, [filters, cramMode, timelineScope, selectedPrintUnit, activeTrickyTopic]);

  const decomposedStepEvents = useMemo(
    () => decomposeEventsToStepEvents(database.events),
    [database.events]
  );

  const timelineSourceEvents = useMemo(
    () =>
      activeView === 'timeline' && timelineGranularity === 'steps'
        ? decomposedStepEvents
        : database.events,
    [activeView, timelineGranularity, decomposedStepEvents, database.events]
  );

  const baseEventsForFiltering = useMemo(() => {
    if (!activeTrickyTopic) return timelineSourceEvents;
    const idSet = new Set(activeTrickyTopic.eventIds);
    return timelineSourceEvents.filter((ev) =>
      idSet.has(getCanonicalEventId(ev))
    );
  }, [timelineSourceEvents, activeTrickyTopic]);

  const eventsBeforeColorFilter = useMemo(
    () =>
      filterEvents(
        baseEventsForFiltering,
        { ...effectiveFilters, color: 'all' },
        eventColors
      ),
    [baseEventsForFiltering, effectiveFilters, eventColors]
  );

  const colorCounts = useMemo(
    () => countEventsByColor(eventsBeforeColorFilter, eventColors),
    [eventsBeforeColorFilter, eventColors]
  );

  const filteredEvents = useMemo(
    () => filterEvents(baseEventsForFiltering, effectiveFilters, eventColors),
    [baseEventsForFiltering, effectiveFilters, eventColors]
  );

  // For the multi-print board, apply all filters EXCEPT single-unit filter so all board columns receive their filtered events
  const boardFilteredEvents = useMemo(
    () =>
      filterEvents(
        timelineSourceEvents,
        { ...effectiveFilters, unit: 'all' },
        eventColors
      ),
    [timelineSourceEvents, effectiveFilters, eventColors]
  );

  // Keep selection aligned with current filtered results without auto-selecting/dimming cards
  useEffect(() => {
    if (!selectedEventId) return;
    if (
      activeView === 'timeline' &&
      timelineScope === 'compare' &&
      filters.search.trim() === '' &&
      !activeTrickyTopic
    ) {
      const stillOnBoard = boardFilteredEvents.some(
        (ev) => ev.id === selectedEventId
      );
      if (!stillOnBoard) {
        setIsBoardDetailOpen(false);
        setSelectedEventId(null);
      }
      return;
    }
    const stillVisible = filteredEvents.some((ev) => ev.id === selectedEventId);
    if (!stillVisible) {
      setSelectedEventId(null);
    }
  }, [
    filteredEvents,
    boardFilteredEvents,
    selectedEventId,
    activeView,
    timelineScope,
    filters.search,
    activeTrickyTopic,
  ]);

  const availableCategories = useMemo(() => {
    const present = new Set<EventCategory>();
    for (const ev of database.events) {
      for (const cat of ev.category) {
        present.add(cat);
      }
    }
    return ALL_CATEGORIES.filter((c) => present.has(c));
  }, [database.events]);

  const availableUnits = useMemo(
    () => extractAvailableUnits(database.events),
    [database.events]
  );

  const unitSummaries = useMemo<PrintUnitSummary[]>(() => {
    const sortedAll = sortEventsChronologically(database.events, 'asc');
    return availableUnits.map((unitLabel) => {
      const matching = sortedAll.filter(
        (ev) => extractEventUnit(ev) === unitLabel
      );
      let minYear = Number.POSITIVE_INFINITY;
      let maxYear = Number.NEGATIVE_INFINITY;
      for (const ev of matching) {
        const matches = ev.date.match(/\d{3,4}/g);
        if (!matches) continue;
        for (const m of matches) {
          const y = Number.parseInt(m, 10);
          if (y >= 100 && y <= 2100) {
            if (y < minYear) minYear = y;
            if (y > maxYear) maxYear = y;
          }
        }
      }
      const firstDate = matching[0]?.date ?? '';
      const lastDate = matching[matching.length - 1]?.date ?? '';
      let dateRange = '';
      if (firstDate.includes('世紀') && Number.isFinite(maxYear)) {
        dateRange = `${firstDate}〜${maxYear}`;
      } else if (Number.isFinite(minYear) && Number.isFinite(maxYear)) {
        dateRange = minYear === maxYear ? `${minYear}` : `${minYear}〜${maxYear}`;
      } else if (firstDate) {
        dateRange =
          !lastDate || firstDate === lastDate
            ? firstDate
            : `${firstDate}〜${lastDate}`;
      }
      return {
        unitLabel,
        count: matching.length,
        dateRange,
      };
    });
  }, [database.events, availableUnits]);

  const activePrintUnit =
    !activeTrickyTopic &&
    filters.search.trim() === '' &&
    timelineScope === 'print' &&
    selectedPrintUnit &&
    availableUnits.includes(selectedPrintUnit)
      ? selectedPrintUnit
      : null;

  const activePrintIndex = activePrintUnit
    ? availableUnits.indexOf(activePrintUnit)
    : -1;
  const prevPrintUnit =
    activePrintIndex > 0 ? availableUnits[activePrintIndex - 1] : null;
  const nextPrintUnit =
    activePrintIndex >= 0 && activePrintIndex < availableUnits.length - 1
      ? availableUnits[activePrintIndex + 1]
      : null;

  const selectedEvent = useMemo(
    () =>
      selectedEventId
        ? timelineSourceEvents.find((e) => e.id === selectedEventId) ??
          database.events.find((e) => e.id === selectedEventId) ??
          null
        : null,
    [timelineSourceEvents, database.events, selectedEventId]
  );

  const selectedCanonicalEvent = useMemo(() => {
    if (!selectedEvent) return null;
    if (!selectedEvent.step_meta) return selectedEvent;
    return (
      database.events.find(
        (e) => e.id === selectedEvent.step_meta!.parentEventId
      ) ?? selectedEvent
    );
  }, [selectedEvent, database.events]);

  const selectedEventIndex = useMemo(() => {
    if (!selectedEvent) return -1;
    return filteredEvents.findIndex((e) => e.id === selectedEvent.id);
  }, [filteredEvents, selectedEvent]);

  const prevEvent =
    selectedEventIndex > 0 ? filteredEvents[selectedEventIndex - 1] : null;
  const nextEvent =
    selectedEventIndex >= 0 && selectedEventIndex < filteredEvents.length - 1
      ? filteredEvents[selectedEventIndex + 1]
      : null;

  const handleStepSelectedEvent = useCallback(
    (eventId: string) => {
      let resolvedId = eventId;
      if (
        activeView === 'timeline' &&
        timelineGranularity === 'steps' &&
        !parseStepEventId(eventId)
      ) {
        resolvedId =
          mapSelectionAcrossGranularity(eventId, 'steps', database.events) ??
          eventId;
      }
      if (activeView === 'timeline' && timelineScope === 'print') {
        const canonicalId =
          parseStepEventId(resolvedId)?.parentEventId ?? resolvedId;
        const targetParent = database.events.find((e) => e.id === canonicalId);
        const targetUnit = targetParent ? extractEventUnit(targetParent) : null;
        if (targetUnit && targetUnit !== selectedPrintUnit) {
          setSelectedPrintUnit(targetUnit);
        }
      }
      setSelectedEventId(resolvedId);
      scrollCardIntoView(resolvedId);
    },
    [
      activeView,
      timelineGranularity,
      timelineScope,
      selectedPrintUnit,
      database.events,
      scrollCardIntoView,
    ]
  );

  const handleSelectStepInDetail = useCallback(
    (parentEventId: string, stepIndex: number) => {
      const targetStepId = buildStepEventId(parentEventId, stepIndex);
      if (timelineGranularity !== 'steps') {
        setTimelineGranularity('steps');
      }
      setSelectedEventId(targetStepId);
      scrollCardIntoView(targetStepId);
    },
    [timelineGranularity, scrollCardIntoView]
  );

  const handleChangeTimelineGranularity = useCallback(
    (next: TimelineGranularity) => {
      if (next === timelineGranularity) return;
      const mappedId = mapSelectionAcrossGranularity(
        selectedEventId,
        next,
        database.events
      );
      setTimelineGranularity(next);
      setSelectedEventId(mappedId);
      if (mappedId) {
        scrollCardIntoView(mappedId);
      }
    },
    [timelineGranularity, selectedEventId, database.events, scrollCardIntoView]
  );

  // Global keyboard shortcuts for effortless selection & deselection
  useEffect(() => {
    const anyModalOpen =
      isImportOpen ||
      isColorEditOpen ||
      isTrickyModalOpen ||
      Boolean(editingPersonName) ||
      Boolean(imageModalTarget) ||
      Boolean(lightboxPreview);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (anyModalOpen) return;

      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (
          isPlacesDetailOpen ||
          isBoardDetailOpen ||
          isMobileDetailOpen ||
          selectedEventId !== null
        ) {
          e.preventDefault();
          handleClearSelection();
        }
        return;
      }

      if (isEditable) return;

      if (
        activeView === 'timeline' &&
        timelineScope !== 'compare' &&
        selectedEventId !== null &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        if (e.key === 'ArrowDown' && nextEvent) {
          e.preventDefault();
          handleStepSelectedEvent(nextEvent.id);
        } else if (e.key === 'ArrowUp' && prevEvent) {
          e.preventDefault();
          handleStepSelectedEvent(prevEvent.id);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isImportOpen,
    isColorEditOpen,
    isTrickyModalOpen,
    editingPersonName,
    imageModalTarget,
    lightboxPreview,
    isPlacesDetailOpen,
    isBoardDetailOpen,
    isMobileDetailOpen,
    selectedEventId,
    activeView,
    timelineScope,
    nextEvent,
    prevEvent,
    handleClearSelection,
    handleStepSelectedEvent,
  ]);

  const handleToggleRedSheetMode = useCallback(() => {
    setRedSheetMode((prev) => {
      if (prev) {
        setRevealedTermKeys(new Set());
      }
      return !prev;
    });
  }, []);

  const handleToggleRevealTerm = useCallback((termKey: string) => {
    setRevealedTermKeys((prev) => {
      const next = new Set(prev);
      if (next.has(termKey)) {
        next.delete(termKey);
      } else {
        next.add(termKey);
      }
      return next;
    });
  }, []);

  const handleResetRevealedTerms = useCallback(() => {
    setRevealedTermKeys(new Set());
  }, []);

  const handleToggleCramMode = useCallback(() => {
    setCramMode((prev) => !prev);
  }, []);

  const handleFocusTrickyTopic = useCallback(
    (topic: ExamTrickyTopic) => {
      setActiveTrickyTopic(topic);
      setFilters(DEFAULT_FILTERS);
      setCramMode(false);
      setActiveView('timeline');
      if (topic.eventIds[0]) {
        const nextId =
          timelineGranularity === 'steps'
            ? mapSelectionAcrossGranularity(
                topic.eventIds[0],
                'steps',
                database.events
              )
            : topic.eventIds[0];
        setSelectedEventId(nextId);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [timelineGranularity, database.events]
  );

  const handleJumpToFlashcardsUnit = useCallback((unit: string) => {
    setPendingFlashcardUnit({ unit, nonce: Date.now() });
    setReturnBanner(null);
    setIsMobileDetailOpen(false);
    setIsPlacesDetailOpen(false);
    setIsBoardDetailOpen(false);
    setActiveView('flashcards');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleToggleUnitReviewed = useCallback((unitLabel: string) => {
    setReviewedUnits((prev) => {
      const next = new Set(prev);
      if (next.has(unitLabel)) {
        next.delete(unitLabel);
      } else {
        next.add(unitLabel);
      }
      return next;
    });
  }, []);

  const handleRecordQuizSession = useCallback((record: QuizSessionRecord) => {
    setQuizHistory((prev) => [record, ...prev].slice(0, 30));
  }, []);

  const handleJumpToTimelinePrintFromMastery = useCallback(
    (unitLabel: string) => {
      setActiveTrickyTopic(null);
      setCramMode(false);
      setFilters((prev) => ({
        ...DEFAULT_FILTERS,
        sortOrder: prev.sortOrder,
      }));
      setSelectedPrintUnit(unitLabel);
      setTimelineScope('print');
      setIsBoardDetailOpen(false);
      setIsMobileDetailOpen(false);
      setReturnBanner({
        from: 'mastery',
        label: 'テスト対策へ戻る',
        contextNote: unitLabel,
      });
      setActiveView('timeline');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const handleJumpToTimelineEvent = useCallback(
    (
      eventId: string,
      from: 'flashcards' | 'mastery',
      contextNote?: string,
      preferredStepIndex?: number
    ) => {
      const canonicalId = parseStepEventId(eventId)?.parentEventId ?? eventId;
      const target = database.events.find((e) => e.id === canonicalId);
      const targetUnit = target ? extractEventUnit(target) : null;
      setActiveTrickyTopic(null);
      setCramMode(false);
      setFilters((prev) => ({
        ...DEFAULT_FILTERS,
        sortOrder: prev.sortOrder,
      }));
      if (targetUnit) {
        setSelectedPrintUnit(targetUnit);
        setTimelineScope('print');
      } else {
        setTimelineScope('all');
      }
      let resolvedId = canonicalId;
      if (timelineGranularity === 'steps') {
        const stepCount = target?.flow_steps?.length ?? 0;
        if (
          typeof preferredStepIndex === 'number' &&
          preferredStepIndex >= 0 &&
          preferredStepIndex < stepCount
        ) {
          resolvedId = buildStepEventId(canonicalId, preferredStepIndex);
        } else {
          resolvedId =
            mapSelectionAcrossGranularity(
              canonicalId,
              'steps',
              database.events
            ) ?? canonicalId;
        }
      }
      setSelectedEventId(resolvedId);
      setIsBoardDetailOpen(false);
      setIsMobileDetailOpen(true);
      setReturnBanner({
        from,
        label: from === 'flashcards' ? '一問一答へ戻る' : 'テスト対策へ戻る',
        contextNote: contextNote ?? target?.title,
      });
      setActiveView('timeline');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [database.events, timelineGranularity]
  );

  const handleInspectFlashcardInTimeline = useCallback(
    (card: Flashcard) => {
      const matched = findMatchingTimelineEvent(card, database.events);
      if (matched) {
        const backTerm = card.back.trim();
        let matchedStepIdx: number | undefined;
        if (backTerm && matched.flow_steps && matched.flow_steps.length > 0) {
          const foundIdx = matched.flow_steps.findIndex(
            (s) =>
              s.title.includes(backTerm) ||
              (s.detail?.includes(backTerm) ?? false)
          );
          if (foundIdx >= 0) {
            matchedStepIdx = foundIdx;
          }
        }
        handleJumpToTimelineEvent(
          matched.id,
          'flashcards',
          `一問一答 No.${card.number}「${card.back}」`,
          matchedStepIdx
        );
        return;
      }
      const numMatch = card.unit.match(/^(\d+)\./)?.[1];
      const fallbackUnit =
        availableUnits.find((u) => u === card.unit) ??
        (numMatch
          ? availableUnits.find((u) => u.match(/^(\d+)\./)?.[1] === numMatch)
          : undefined);
      setActiveTrickyTopic(null);
      setCramMode(false);
      setFilters((prev) => ({
        ...DEFAULT_FILTERS,
        sortOrder: prev.sortOrder,
      }));
      if (fallbackUnit) {
        setSelectedPrintUnit(fallbackUnit);
        setTimelineScope('print');
      } else {
        setTimelineScope('all');
      }
      setIsBoardDetailOpen(false);
      setReturnBanner({
        from: 'flashcards',
        label: '一問一答へ戻る',
        contextNote: `一問一答 No.${card.number}「${card.back}」`,
      });
      setActiveView('timeline');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [database.events, availableUnits, handleJumpToTimelineEvent]
  );

  const handleSelectEvent = (eventId: string) => {
    const nextId = toggleSelectedEventId(selectedEventId, eventId);
    setSelectedEventId(nextId);
    if (nextId === null) {
      setIsPlacesDetailOpen(false);
      setIsMobileDetailOpen(false);
      setIsBoardDetailOpen(false);
      return;
    }
    if (activeView === 'places') {
      setIsPlacesDetailOpen(true);
    } else {
      setIsMobileDetailOpen(true);
    }
  };

  const handleSelectBoardEvent = (eventId: string) => {
    if (isBoardDetailOpen && selectedEventId === eventId) {
      handleClearSelection();
      return;
    }
    setSelectedEventId(eventId);
    setIsBoardDetailOpen(true);
  };

  const handleFocusSinglePrintFromBoard = (unitLabel: string) => {
    setActiveTrickyTopic(null);
    setFilters((prev) => ({ ...prev, search: '' }));
    setSelectedPrintUnit(unitLabel);
    setTimelineScope('print');
    setIsBoardDetailOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChangeTimelineScope = useCallback(
    (nextScope: TimelineScope) => {
      setTimelineScope(nextScope);
      setIsBoardDetailOpen(false);
      setIsMobileDetailOpen(false);
      setSelectedEventId(null);
      setActiveTrickyTopic(null);
      if (
        nextScope === 'print' &&
        (!selectedPrintUnit || !availableUnits.includes(selectedPrintUnit)) &&
        availableUnits.length > 0
      ) {
        setSelectedPrintUnit(availableUnits[0]);
      }
    },
    [selectedPrintUnit, availableUnits]
  );

  const handleChangeView = (nextView: ViewMode) => {
    setActiveView(nextView);
    setReturnBanner(null);
    if (nextView === 'places' && selectedEventId) {
      const parsed = parseStepEventId(selectedEventId);
      if (parsed) {
        setSelectedEventId(parsed.parentEventId);
      }
    }
    if (nextView !== 'places') {
      setIsPlacesDetailOpen(false);
    }
    if (nextView !== 'timeline') {
      setIsBoardDetailOpen(false);
    }
    window.scrollTo({ top: 0 });
  };

  const handleJumpToEventFromPeople = (eventId: string) => {
    const canonicalId = parseStepEventId(eventId)?.parentEventId ?? eventId;
    const target = database.events.find((e) => e.id === canonicalId);
    const targetUnit = target ? extractEventUnit(target) : null;
    if (targetUnit) {
      setActiveTrickyTopic(null);
      setFilters((prev) => ({ ...prev, search: '' }));
      setSelectedPrintUnit(targetUnit);
      setTimelineScope('print');
    }
    const resolvedId =
      timelineGranularity === 'steps'
        ? mapSelectionAcrossGranularity(
            canonicalId,
            'steps',
            database.events
          ) ?? canonicalId
        : canonicalId;
    setSelectedEventId(resolvedId);
    setActiveView('timeline');
    setIsMobileDetailOpen(true);
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setCramMode(false);
    setActiveTrickyTopic(null);
  };

  const handleSelectPrintUnit = useCallback((unit: string) => {
    setActiveTrickyTopic(null);
    setSelectedEventId(null);
    setIsMobileDetailOpen(false);
    setFilters((prev) => ({
      ...prev,
      search: '',
    }));
    if (unit === 'all') {
      setTimelineScope('all');
    } else {
      setSelectedPrintUnit(unit);
      setTimelineScope('print');
    }
  }, []);

  const handleAssignColor = (eventId: string, colorId: ColorId) => {
    const canonicalId = parseStepEventId(eventId)?.parentEventId ?? eventId;
    setEventColors((prev) => {
      const next = { ...prev };
      if (colorId === 'none') {
        delete next[canonicalId];
      } else {
        next[canonicalId] = colorId;
      }
      return next;
    });
  };

  const handleUpdateColorLabel = (
    colorId: AssignedColorId,
    label: string
  ) => {
    setColorLabels((prev) => ({
      ...prev,
      [colorId]: label,
    }));
  };

  const handleAutoAssignByCategory = () => {
    setEventColors(autoAssignColorsByCategory(database.events));
    setColorLabels(DEFAULT_COLOR_LABELS);
    if (filters.color !== 'all') {
      setFilters((prev) => ({ ...prev, color: 'all' }));
    }
  };

  const handleAutoAssignByImportance = () => {
    setEventColors(autoAssignColorsByImportance(database.events));
    setColorLabels(IMPORTANCE_COLOR_LABELS);
    if (filters.color !== 'all') {
      setFilters((prev) => ({ ...prev, color: 'all' }));
    }
  };

  const handleApplyLabelPreset = (
    preset: 'category' | 'study' | 'importance'
  ) => {
    if (preset === 'category') {
      setColorLabels(DEFAULT_COLOR_LABELS);
    } else if (preset === 'importance') {
      setColorLabels(IMPORTANCE_COLOR_LABELS);
    } else {
      setColorLabels(STUDY_COLOR_LABELS);
    }
  };

  const handleClearAllColors = () => {
    setEventColors({});
    if (filters.color !== 'all') {
      setFilters((prev) => ({ ...prev, color: 'all' }));
    }
  };

  const handleSavePersonProfile = (
    name: string,
    profile: PersonProfile | null
  ) => {
    wikiCheckedRef.current.add(name);
    setPersonProfiles((prev) => {
      const next = { ...prev };
      if (!profile) {
        delete next[name];
      } else {
        next[name] = profile;
      }
      return next;
    });
  };

  const handleSaveEventImage = (payload: { url: string; caption?: string }) => {
    if (!imageModalTarget) return;
    if (imageModalTarget.image) {
      const targetImageId = imageModalTarget.image.id;
      setEventImages((prev) =>
        updateEventImage(prev, imageModalTarget.eventId, targetImageId, payload)
      );
    } else {
      setEventImages((prev) =>
        addEventImage(prev, imageModalTarget.eventId, payload)
      );
    }
  };

  const handleRemoveEventImage = (eventId: string, imageId: string) => {
    const canonicalId = parseStepEventId(eventId)?.parentEventId ?? eventId;
    setEventImages((prev) => removeEventImage(prev, canonicalId, imageId));
  };

  const handleApplyDatabase = (
    incoming: HistoricalDatabase,
    mode: 'replace' | 'merge',
    title?: string
  ) => {
    const nextDb =
      mode === 'merge'
        ? mergeHistoricalDatabases(database, incoming)
        : incoming;

    setDatabase(nextDb);
    if (title) {
      setDatasetTitle(mode === 'merge' ? `${datasetTitle} + ${title}` : title);
    }
    const nextUnits = extractAvailableUnits(nextDb.events);
    setFilters(DEFAULT_FILTERS);
    setSelectedPrintUnit(nextUnits[0] ?? '');
    setTimelineScope('all');
    const nextPreset = resolvePresetUnits(PRINT_RELATION_PRESETS[0], nextUnits);
    setBoardUnits(
      nextPreset.length >= 2 ? nextPreset : nextUnits.slice(0, 3)
    );
    setCramMode(false);
    setActiveTrickyTopic(null);
    setSelectedEventId(null);
    setIsMobileDetailOpen(false);
    setIsPlacesDetailOpen(false);
    setIsBoardDetailOpen(false);
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(database, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'historical-timeline.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const showDesktopMultiPrintBoard =
    activeView === 'timeline' &&
    timelineScope === 'compare' &&
    availableUnits.length >= 2 &&
    filters.search.trim() === '' &&
    !activeTrickyTopic;

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917]">
      <Header
        activeView={activeView}
        onChangeView={handleChangeView}
        onOpenImport={() => setIsImportOpen(true)}
      />

      {activeView !== 'people' &&
        activeView !== 'flashcards' &&
        activeView !== 'mastery' && (
          <FilterToolbar
            datasetTitle={datasetTitle}
            totalCount={timelineSourceEvents.length}
            filteredCount={filteredEvents.length}
            activeView={activeView}
            timelineScope={timelineScope}
            onChangeTimelineScope={handleChangeTimelineScope}
            timelineGranularity={timelineGranularity}
            selectedPrintUnit={selectedPrintUnit}
            prevPrintUnit={prevPrintUnit}
            nextPrintUnit={nextPrintUnit}
            onSelectPrintUnit={handleSelectPrintUnit}
            groupMode={groupMode}
            onChangeGroupMode={setGroupMode}
            availableCategories={availableCategories}
            unitSummaries={unitSummaries}
            filters={filters}
            colorCounts={colorCounts}
            colorLabels={colorLabels}
            redSheetMode={redSheetMode}
            onToggleRedSheetMode={handleToggleRedSheetMode}
            cramMode={cramMode}
            onToggleCramMode={handleToggleCramMode}
            expandAllFlows={expandAllFlows}
            onToggleExpandAllFlows={() => setExpandAllFlows((prev) => !prev)}
            revealedCount={revealedTermKeys.size}
            onResetRevealedTerms={handleResetRevealedTerms}
            activeTrickyTitle={activeTrickyTopic?.title ?? null}
            onOpenTrickyFocus={() => setIsTrickyModalOpen(true)}
            onClearTrickyFocus={() => setActiveTrickyTopic(null)}
            onOpenColorEdit={() => setIsColorEditOpen(true)}
            onChangeFilters={setFilters}
            onResetFilters={handleResetFilters}
          />
        )}

      <main
        onClick={(e) => {
          if (selectedEventId === null) return;
          if (activeView !== 'timeline' && activeView !== 'places') return;
          if (window.getSelection()?.toString()) return;
          const target = e.target as HTMLElement | null;
          if (
            target?.closest(
              'button, a, input, select, textarea, label, [role="button"], [role="dialog"], article, aside, [data-keep-selection]'
            )
          ) {
            return;
          }
          handleClearSelection();
        }}
        className={`flex-1 w-full mx-auto px-3.5 sm:px-6 lg:px-8 pt-5 pb-24 md:py-6 ${
          showDesktopMultiPrintBoard ? 'max-w-[1440px]' : 'max-w-[1280px]'
        }`}
      >
        {activeView === 'timeline' && returnBanner && (
          <div
            data-testid="timeline-return-banner"
            className="mb-4 px-3.5 py-2.5 bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                data-testid="timeline-return-banner-btn"
                onClick={() => {
                  const dest = returnBanner.from;
                  setReturnBanner(null);
                  setIsMobileDetailOpen(false);
                  setActiveView(dest);
                  window.scrollTo({ top: 0 });
                }}
                className="inline-flex items-center gap-1 min-h-[34px] px-2.5 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{returnBanner.label}</span>
              </button>
              {returnBanner.contextNote && (
                <span className="text-xs text-[#1E3A8A] truncate">
                  参照元: {returnBanner.contextNote}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setReturnBanner(null)}
              aria-label="戻るバーを閉じる"
              className="p-1 text-[#1E3A8A]/70 hover:text-[#1E3A8A] shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {activeView === 'mastery' ? (
          <ExamMasteryCenter
            availableUnits={availableUnits}
            timelineEvents={database.events}
            reviewedUnits={reviewedUnits}
            quizHistory={quizHistory}
            onToggleUnitReviewed={handleToggleUnitReviewed}
            onRecordQuizSession={handleRecordQuizSession}
            onJumpToTimelinePrint={handleJumpToTimelinePrintFromMastery}
            onJumpToTimelineEvent={(eventId, from) =>
              handleJumpToTimelineEvent(eventId, from)
            }
            onJumpToFlashcardsUnit={handleJumpToFlashcardsUnit}
          />
        ) : activeView === 'flashcards' ? (
          <FlashcardWorkspace
            pendingUnitLaunch={pendingFlashcardUnit}
            onConsumePendingUnitLaunch={() => setPendingFlashcardUnit(null)}
            onReturnToTimeline={() => handleChangeView('timeline')}
            onInspectCardInTimeline={handleInspectFlashcardInTimeline}
          />
        ) : activeView === 'people' ? (
          <PeopleDirectoryView
            events={database.events}
            eventColors={eventColors}
            colorLabels={colorLabels}
            personProfiles={personProfiles}
            isFetchingWiki={isFetchingWiki}
            onFetchMissingWikiPortraits={handleFetchMissingWikiPortraits}
            onEditPersonPhoto={setEditingPersonName}
            onJumpToEvent={handleJumpToEventFromPeople}
          />
        ) : activeView === 'places' ? (
          <PlaceTimelineView
            events={filteredEvents}
            allEvents={database.events}
            selectedEventId={selectedEvent?.id ?? null}
            eventColors={eventColors}
            colorLabels={colorLabels}
            personProfiles={personProfiles}
            onSelectEvent={handleSelectEvent}
            onClearSelection={() => setSelectedEventId(null)}
            onResetFilters={handleResetFilters}
          />
        ) : (
          <>
            {/* PC Multi-Print Side-by-Side Board (lg and up when board mode active) */}
            {showDesktopMultiPrintBoard && (
              <div className="hidden lg:block">
                <PrintBoardView
                  allEvents={database.events}
                  filteredEvents={boardFilteredEvents}
                  availableUnits={availableUnits}
                  boardUnits={boardUnits}
                  onChangeBoardUnits={setBoardUnits}
                  timelineGranularity={timelineGranularity}
                  onChangeTimelineGranularity={handleChangeTimelineGranularity}
                  selectedEventId={
                    isBoardDetailOpen ? selectedEvent?.id ?? null : null
                  }
                  eventColors={eventColors}
                  colorLabels={colorLabels}
                  redSheetMode={redSheetMode}
                  cramMode={cramMode}
                  expandAllFlows={expandAllFlows}
                  revealedTermKeys={revealedTermKeys}
                  onToggleRevealTerm={handleToggleRevealTerm}
                  onSelectEvent={handleSelectBoardEvent}
                  onClearSelection={() => {
                    setSelectedEventId(null);
                    setIsBoardDetailOpen(false);
                  }}
                  onFocusSinglePrint={handleFocusSinglePrintFromBoard}
                  onJumpToFlashcardsUnit={handleJumpToFlashcardsUnit}
                />
              </div>
            )}

            {/* Single-Print / Mobile Focused Timeline View */}
            <div
              className={`${
                showDesktopMultiPrintBoard ? 'grid lg:hidden' : 'grid'
              } grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start`}
            >
              <div className="lg:col-span-7 xl:col-span-8 min-w-0">
                <TimelineView
                  events={filteredEvents}
                  allEvents={database.events}
                  totalUnfilteredCount={timelineSourceEvents.length}
                  selectedEventId={selectedEvent?.id ?? null}
                  groupMode={groupMode}
                  timelineGranularity={timelineGranularity}
                  onChangeTimelineGranularity={handleChangeTimelineGranularity}
                  activePrintUnit={activePrintUnit}
                  prevPrintUnit={prevPrintUnit}
                  nextPrintUnit={nextPrintUnit}
                  onSelectPrintUnit={handleSelectPrintUnit}
                  onJumpToFlashcardsUnit={handleJumpToFlashcardsUnit}
                  isActivePrintReviewed={
                    activePrintUnit ? reviewedUnits.has(activePrintUnit) : false
                  }
                  onTogglePrintReviewed={handleToggleUnitReviewed}
                  eventColors={eventColors}
                  colorLabels={colorLabels}
                  redSheetMode={redSheetMode}
                  cramMode={cramMode}
                  expandAllFlows={expandAllFlows}
                  revealedTermKeys={revealedTermKeys}
                  onToggleRevealTerm={handleToggleRevealTerm}
                  onSelectEvent={handleSelectEvent}
                  onClearSelection={handleClearSelection}
                  onOpenColorEdit={() => setIsColorEditOpen(true)}
                  onResetFilters={handleResetFilters}
                />
              </div>

              {/* Desktop sticky detail inspector (single-print mode) */}
              <aside
                aria-label="出来事の詳細インスペクター"
                className="hidden lg:block lg:col-span-5 xl:col-span-4 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto archival-scroll"
              >
                <EventDetailPanel
                  event={selectedEvent}
                  allEvents={database.events}
                  eventColors={eventColors}
                  colorLabels={colorLabels}
                  personProfiles={personProfiles}
                  eventImages={
                    selectedEvent
                      ? eventImages[getCanonicalEventId(selectedEvent)] ?? []
                      : []
                  }
                  redSheetMode={redSheetMode}
                  revealedTermKeys={revealedTermKeys}
                  onToggleRevealTerm={handleToggleRevealTerm}
                  onJumpToFlashcardsUnit={handleJumpToFlashcardsUnit}
                  prevEventTitle={prevEvent?.title ?? null}
                  nextEventTitle={nextEvent?.title ?? null}
                  onSelectPrevEvent={
                    prevEvent
                      ? () => handleStepSelectedEvent(prevEvent.id)
                      : undefined
                  }
                  onSelectNextEvent={
                    nextEvent
                      ? () => handleStepSelectedEvent(nextEvent.id)
                      : undefined
                  }
                  onSelectStep={handleSelectStepInDetail}
                  onEditPersonPhoto={setEditingPersonName}
                  onOpenAddImage={(eventId) =>
                    setImageModalTarget({
                      eventId:
                        parseStepEventId(eventId)?.parentEventId ?? eventId,
                      image: null,
                    })
                  }
                  onEditImage={(eventId, image) =>
                    setImageModalTarget({
                      eventId:
                        parseStepEventId(eventId)?.parentEventId ?? eventId,
                      image,
                    })
                  }
                  onRemoveImage={handleRemoveEventImage}
                  onPreviewImage={(eventTitle, image) =>
                    setLightboxPreview({ eventTitle, image })
                  }
                  onSelectEvent={handleStepSelectedEvent}
                  onClose={handleClearSelection}
                />
              </aside>
            </div>
          </>
        )}
      </main>

      {/* Mobile One-Handed Floating Quick Controls (Red Sheet + Back to Top while scrolled) */}
      {activeView === 'timeline' &&
        showMobileQuickDock &&
        !isMobileDetailOpen &&
        !isTrickyModalOpen && (
          <div
            data-testid="mobile-floating-dock"
            className="md:hidden fixed right-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 flex flex-col items-end gap-2"
          >
            <button
              type="button"
              onClick={handleToggleRedSheetMode}
              aria-pressed={redSheetMode}
              aria-label="赤シート切替"
              className={`min-h-[44px] px-3.5 rounded-xl border shadow-md inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                redSheetMode
                  ? 'bg-[#9A3412] text-[#FBF9F5] border-[#9A3412]'
                  : 'bg-[#FBF9F5]/95 text-[#1C1917] border-[#D6CEBE]'
              }`}
            >
              {redSheetMode ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4 text-[#9A3412]" aria-hidden="true" />
              )}
              <span>{redSheetMode ? '赤シートON' : '赤シート'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label="ページ上部へ戻る"
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[#D6CEBE] bg-[#FBF9F5]/95 text-[#1C1917] shadow-md flex items-center justify-center"
            >
              <ArrowUp className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

      {/* Mobile slide-over detail drawer for Timeline view */}
      {isMobileDetailOpen && selectedEvent && activeView === 'timeline' && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-[#1C1917]/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClearSelection();
          }}
        >
          <div className="w-full sm:max-w-lg max-h-[88dvh] overflow-y-auto archival-scroll rounded-t-2xl sm:rounded-xl shadow-2xl bg-white pb-safe">
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-white">
              <div className="w-10 h-1 bg-[#D6CEBE] rounded-full" />
            </div>
            <EventDetailPanel
              event={selectedEvent}
              allEvents={database.events}
              eventColors={eventColors}
              colorLabels={colorLabels}
              personProfiles={personProfiles}
              eventImages={
                eventImages[getCanonicalEventId(selectedEvent)] ?? []
              }
              redSheetMode={redSheetMode}
              revealedTermKeys={revealedTermKeys}
              onToggleRevealTerm={handleToggleRevealTerm}
              onJumpToFlashcardsUnit={handleJumpToFlashcardsUnit}
              prevEventTitle={prevEvent?.title ?? null}
              nextEventTitle={nextEvent?.title ?? null}
              onSelectPrevEvent={
                prevEvent
                  ? () => handleStepSelectedEvent(prevEvent.id)
                  : undefined
              }
              onSelectNextEvent={
                nextEvent
                  ? () => handleStepSelectedEvent(nextEvent.id)
                  : undefined
              }
              onSelectStep={handleSelectStepInDetail}
              onEditPersonPhoto={setEditingPersonName}
              onOpenAddImage={(eventId) =>
                setImageModalTarget({
                  eventId: parseStepEventId(eventId)?.parentEventId ?? eventId,
                  image: null,
                })
              }
              onEditImage={(eventId, image) =>
                setImageModalTarget({
                  eventId: parseStepEventId(eventId)?.parentEventId ?? eventId,
                  image,
                })
              }
              onRemoveImage={handleRemoveEventImage}
              onPreviewImage={(eventTitle, image) =>
                setLightboxPreview({ eventTitle, image })
              }
              onSelectEvent={handleStepSelectedEvent}
              onCloseMobile={handleClearSelection}
            />
          </div>
        </div>
      )}

      {/* Desktop Slide-over Detail Drawer for Multi-Print Board */}
      {isBoardDetailOpen && selectedEvent && showDesktopMultiPrintBoard && (
        <div
          className="hidden lg:flex fixed inset-0 z-40 bg-[#1C1917]/30 backdrop-blur-[1px] justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="出来事の詳細"
          data-testid="board-detail-drawer"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClearSelection();
          }}
        >
          <div className="w-full max-w-[460px] h-full bg-[#FBF9F5] border-l border-[#E6E0D6] shadow-2xl overflow-y-auto archival-scroll p-4">
            <EventDetailPanel
              event={selectedEvent}
              allEvents={database.events}
              eventColors={eventColors}
              colorLabels={colorLabels}
              personProfiles={personProfiles}
              eventImages={
                eventImages[getCanonicalEventId(selectedEvent)] ?? []
              }
              redSheetMode={redSheetMode}
              revealedTermKeys={revealedTermKeys}
              onToggleRevealTerm={handleToggleRevealTerm}
              onJumpToFlashcardsUnit={handleJumpToFlashcardsUnit}
              onSelectStep={handleSelectStepInDetail}
              onEditPersonPhoto={setEditingPersonName}
              onOpenAddImage={(eventId) =>
                setImageModalTarget({
                  eventId: parseStepEventId(eventId)?.parentEventId ?? eventId,
                  image: null,
                })
              }
              onEditImage={(eventId, image) =>
                setImageModalTarget({
                  eventId: parseStepEventId(eventId)?.parentEventId ?? eventId,
                  image,
                })
              }
              onRemoveImage={handleRemoveEventImage}
              onPreviewImage={(eventTitle, image) =>
                setLightboxPreview({ eventTitle, image })
              }
              onSelectEvent={(nextId) => {
                const resolvedId =
                  timelineGranularity === 'steps' && !parseStepEventId(nextId)
                    ? mapSelectionAcrossGranularity(
                        nextId,
                        'steps',
                        database.events
                      ) ?? nextId
                    : nextId;
                setSelectedEventId(resolvedId);
                const canonicalId =
                  parseStepEventId(resolvedId)?.parentEventId ?? resolvedId;
                const nextEv = database.events.find(
                  (e) => e.id === canonicalId
                );
                const nextUnit = nextEv ? extractEventUnit(nextEv) : null;
                if (nextUnit && !boardUnits.includes(nextUnit)) {
                  const nextBoard =
                    boardUnits.length >= 3
                      ? [...boardUnits.slice(0, 2), nextUnit]
                      : [...boardUnits, nextUnit];
                  setBoardUnits(
                    availableUnits.filter((u) => nextBoard.includes(u))
                  );
                }
              }}
              onClose={handleClearSelection}
            />
          </div>
        </div>
      )}

      {/* Slide-over detail drawer for Full-Width Places view */}
      {isPlacesDetailOpen && selectedEvent && activeView === 'places' && (
        <div
          className="fixed inset-0 z-40 bg-[#1C1917]/40 backdrop-blur-[2px] flex justify-end items-end sm:items-stretch"
          role="dialog"
          aria-modal="true"
          aria-label="出来事の詳細"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClearSelection();
          }}
        >
          <div className="w-full sm:max-w-[440px] max-h-[88dvh] sm:max-h-screen sm:h-full bg-[#FBF9F5] border-l border-[#E6E0D6] shadow-2xl overflow-y-auto archival-scroll p-3 sm:p-4 rounded-t-2xl sm:rounded-none pb-safe">
            <div className="sm:hidden flex justify-center pb-2">
              <div className="w-10 h-1 bg-[#D6CEBE] rounded-full" />
            </div>
            <EventDetailPanel
              event={selectedEvent}
              allEvents={database.events}
              eventColors={eventColors}
              colorLabels={colorLabels}
              personProfiles={personProfiles}
              eventImages={eventImages[selectedEvent.id] ?? []}
              redSheetMode={redSheetMode}
              revealedTermKeys={revealedTermKeys}
              onToggleRevealTerm={handleToggleRevealTerm}
              onJumpToFlashcardsUnit={handleJumpToFlashcardsUnit}
              prevEventTitle={prevEvent?.title ?? null}
              nextEventTitle={nextEvent?.title ?? null}
              onSelectPrevEvent={
                prevEvent
                  ? () => handleStepSelectedEvent(prevEvent.id)
                  : undefined
              }
              onSelectNextEvent={
                nextEvent
                  ? () => handleStepSelectedEvent(nextEvent.id)
                  : undefined
              }
              onEditPersonPhoto={setEditingPersonName}
              onOpenAddImage={(eventId) =>
                setImageModalTarget({ eventId, image: null })
              }
              onEditImage={(eventId, image) =>
                setImageModalTarget({ eventId, image })
              }
              onRemoveImage={handleRemoveEventImage}
              onPreviewImage={(eventTitle, image) =>
                setLightboxPreview({ eventTitle, image })
              }
              onSelectEvent={handleStepSelectedEvent}
              onClose={handleClearSelection}
            />
          </div>
        </div>
      )}

      <ExamTrickyFocusPanel
        isOpen={isTrickyModalOpen}
        onClose={() => setIsTrickyModalOpen(false)}
        activeTopicId={activeTrickyTopic?.id ?? null}
        redSheetMode={redSheetMode}
        revealedTermKeys={revealedTermKeys}
        onToggleRevealTerm={handleToggleRevealTerm}
        onFocusTopicOnTimeline={handleFocusTrickyTopic}
        onJumpToFlashcardsUnit={handleJumpToFlashcardsUnit}
      />

      <ImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onExportJson={handleExportJson}
        onApplyDatabase={handleApplyDatabase}
      />

      <PersonPhotoModal
        personName={editingPersonName}
        currentProfile={
          editingPersonName ? personProfiles[editingPersonName] : undefined
        }
        onSave={handleSavePersonProfile}
        onClose={() => setEditingPersonName(null)}
      />

      <EventImageModal
        isOpen={Boolean(imageModalTarget)}
        eventTitle={
          imageModalTarget
            ? database.events.find((e) => e.id === imageModalTarget.eventId)
                ?.title ?? ''
            : ''
        }
        editingImage={imageModalTarget?.image ?? null}
        onSave={handleSaveEventImage}
        onDelete={
          imageModalTarget?.image
            ? () =>
                handleRemoveEventImage(
                  imageModalTarget.eventId,
                  imageModalTarget.image!.id
                )
            : undefined
        }
        onClose={() => setImageModalTarget(null)}
      />

      <EventImageLightbox
        image={lightboxPreview?.image ?? null}
        eventTitle={lightboxPreview?.eventTitle ?? ''}
        onClose={() => setLightboxPreview(null)}
      />

      <ColorEditModal
        isOpen={isColorEditOpen}
        events={database.events}
        selectedEvent={selectedCanonicalEvent}
        eventColors={eventColors}
        colorLabels={colorLabels}
        onAssignColor={handleAssignColor}
        onUpdateColorLabel={handleUpdateColorLabel}
        onApplyLabelPreset={handleApplyLabelPreset}
        onAutoAssignByCategory={handleAutoAssignByCategory}
        onAutoAssignByImportance={handleAutoAssignByImportance}
        onClearAllColors={handleClearAllColors}
        onClose={() => setIsColorEditOpen(false)}
      />
    </div>
  );
}
