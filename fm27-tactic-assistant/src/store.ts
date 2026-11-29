import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AppState,
  AuditEntry,
  AutomationActionId,
  AutomationMode,
  Club,
  Fixture,
  MatchPlan,
  MatchResult,
  SavedTactic,
  ScoutTarget,
  Settings,
  Tactic,
} from './types';
import { sampleClubs } from './data/sample';

const STORAGE_KEY = 'fm27-tactic-assistant-v1';

const DEFAULT_AUTOMATION: Record<AutomationActionId, AutomationMode> = {
  lineup: 'auto',
  bench: 'auto',
  tactic: 'confirm',
  roles: 'confirm',
  subs: 'confirm',
  marking: 'confirm',
  training: 'auto',
  transfers: 'confirm',
};

const DEFAULT_SETTINGS: Settings = {
  fullAuto: true,
  confirmImportant: true,
  autoExport: false,
  language: 'de',
  automation: DEFAULT_AUTOMATION,
};

function initialState(): AppState {
  return {
    clubs: sampleClubs(),
    tactics: [],
    fixtures: [],
    plans: [],
    library: [],
    results: [],
    targets: [],
    log: [],
    settings: DEFAULT_SETTINGS,
  };
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || !Array.isArray(parsed.clubs)) return initialState();
    return {
      clubs: parsed.clubs,
      tactics: Array.isArray(parsed.tactics) ? parsed.tactics : [],
      fixtures: Array.isArray(parsed.fixtures) ? parsed.fixtures : [],
      plans: Array.isArray(parsed.plans) ? parsed.plans : [],
      library: Array.isArray(parsed.library) ? parsed.library : [],
      results: Array.isArray(parsed.results) ? parsed.results : [],
      targets: Array.isArray(parsed.targets) ? parsed.targets : [],
      log: Array.isArray(parsed.log) ? parsed.log : [],
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
        automation: { ...DEFAULT_AUTOMATION, ...(parsed.settings?.automation ?? {}) },
      },
    };
  } catch {
    return initialState();
  }
}

export interface Store {
  state: AppState;
  addClubs: (clubs: Club[]) => void;
  importSnapshot: (club: Club, fixtures: Fixture[], results: MatchResult[]) => void;
  removeClub: (clubId: string) => void;
  setTactics: (tactics: Tactic[]) => void;
  upsertTactic: (tactic: Tactic) => void;
  clearTactics: () => void;
  addFixture: (fixture: Fixture) => void;
  removeFixture: (fixtureId: string) => void;
  setPlans: (plans: MatchPlan[]) => void;
  setPlansForClub: (clubId: string, plans: MatchPlan[]) => void;
  setCondition: (clubId: string, playerId: string, condition: number) => void;
  resetConditions: (clubId: string) => void;
  saveTactic: (entry: SavedTactic) => void;
  removeSavedTactic: (entryId: string) => void;
  addResult: (result: MatchResult) => void;
  removeResult: (resultId: string) => void;
  addTarget: (target: ScoutTarget) => void;
  removeTarget: (targetId: string) => void;
  setAutomation: (action: AutomationActionId, mode: AutomationMode) => void;
  log: (action: string, detail: string) => void;
  clearLog: () => void;
  updateSettings: (patch: Partial<Settings>) => void;
  resetAll: () => void;
  playerCount: number;
}

export function useStore(): Store {
  const [state, setState] = useState<AppState>(loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* Quota überschritten – App läuft ohne Persistenz weiter. */
    }
  }, [state]);

  const addClubs = useCallback((clubs: Club[]) => {
    setState((current) => ({ ...current, clubs: [...current.clubs, ...clubs] }));
  }, []);

  const importSnapshot = useCallback((club: Club, fixtures: Fixture[], results: MatchResult[]) => {
    setState((current) => ({
      ...current,
      clubs: [...current.clubs.filter((entry) => entry.id !== club.id && entry.name !== club.name), club],
      fixtures: [...current.fixtures.filter((fixture) => fixture.clubId !== club.id), ...fixtures],
      results: [...current.results.filter((result) => result.clubId !== club.id), ...results],
      tactics: current.tactics.filter((tactic) => tactic.clubId !== club.id),
      plans: current.plans.filter((plan) => plan.tactic.clubId !== club.id),
    }));
  }, []);

  const removeClub = useCallback((clubId: string) => {
    setState((current) => ({
      ...current,
      clubs: current.clubs.filter((club) => club.id !== clubId),
      tactics: current.tactics.filter((tactic) => tactic.clubId !== clubId),
      fixtures: current.fixtures.filter((fixture) => fixture.clubId !== clubId),
      plans: current.plans.filter((plan) => plan.tactic.clubId !== clubId),
      library: current.library.filter((entry) => entry.clubId !== clubId),
      results: current.results.filter((result) => result.clubId !== clubId),
    }));
  }, []);

  const setTactics = useCallback((tactics: Tactic[]) => {
    setState((current) => ({ ...current, tactics }));
  }, []);

  const upsertTactic = useCallback((tactic: Tactic) => {
    setState((current) => {
      const exists = current.tactics.some((entry) => entry.clubId === tactic.clubId);
      const tactics = exists
        ? current.tactics.map((entry) => (entry.clubId === tactic.clubId ? tactic : entry))
        : [...current.tactics, tactic];
      return { ...current, tactics };
    });
  }, []);

  const clearTactics = useCallback(() => {
    setState((current) => ({ ...current, tactics: [] }));
  }, []);

  const addFixture = useCallback((fixture: Fixture) => {
    setState((current) => ({ ...current, fixtures: [...current.fixtures, fixture] }));
  }, []);

  const removeFixture = useCallback((fixtureId: string) => {
    setState((current) => ({
      ...current,
      fixtures: current.fixtures.filter((fixture) => fixture.id !== fixtureId),
      plans: current.plans.filter((plan) => plan.fixtureId !== fixtureId),
    }));
  }, []);

  const setPlans = useCallback((plans: MatchPlan[]) => {
    setState((current) => ({ ...current, plans }));
  }, []);

  const setPlansForClub = useCallback((clubId: string, plans: MatchPlan[]) => {
    setState((current) => ({
      ...current,
      plans: [...current.plans.filter((plan) => plan.tactic.clubId !== clubId), ...plans],
    }));
  }, []);

  const setCondition = useCallback((clubId: string, playerId: string, condition: number) => {
    setState((current) => ({
      ...current,
      clubs: current.clubs.map((club) =>
        club.id === clubId
          ? {
              ...club,
              players: club.players.map((player) =>
                player.id === playerId ? { ...player, condition: Math.max(0, Math.min(100, condition)) } : player,
              ),
            }
          : club,
      ),
    }));
  }, []);

  const resetConditions = useCallback((clubId: string) => {
    setState((current) => ({
      ...current,
      clubs: current.clubs.map((club) =>
        club.id === clubId
          ? { ...club, players: club.players.map((player) => ({ ...player, condition: 100 })) }
          : club,
      ),
    }));
  }, []);

  const saveTactic = useCallback((entry: SavedTactic) => {
    setState((current) => ({ ...current, library: [entry, ...current.library].slice(0, 60) }));
  }, []);

  const removeSavedTactic = useCallback((entryId: string) => {
    setState((current) => ({ ...current, library: current.library.filter((entry) => entry.id !== entryId) }));
  }, []);

  const addResult = useCallback((result: MatchResult) => {
    setState((current) => ({ ...current, results: [result, ...current.results] }));
  }, []);

  const removeResult = useCallback((resultId: string) => {
    setState((current) => ({ ...current, results: current.results.filter((result) => result.id !== resultId) }));
  }, []);

  const addTarget = useCallback((target: ScoutTarget) => {
    setState((current) => ({ ...current, targets: [target, ...current.targets] }));
  }, []);

  const removeTarget = useCallback((targetId: string) => {
    setState((current) => ({ ...current, targets: current.targets.filter((target) => target.id !== targetId) }));
  }, []);

  const setAutomation = useCallback((action: AutomationActionId, mode: AutomationMode) => {
    setState((current) => ({
      ...current,
      settings: {
        ...current.settings,
        automation: { ...current.settings.automation, [action]: mode },
      },
    }));
  }, []);

  const log = useCallback((action: string, detail: string) => {
    setState((current) => ({
      ...current,
      log: [
        { id: `log-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`, at: new Date().toISOString(), action, detail },
        ...current.log,
      ].slice(0, 80),
    }));
  }, []);

  const clearLog = useCallback(() => {
    setState((current) => ({ ...current, log: [] as AuditEntry[] }));
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setState((current) => ({ ...current, settings: { ...current.settings, ...patch } }));
  }, []);

  const resetAll = useCallback(() => {
    setState(initialState());
  }, []);

  const playerCount = useMemo(
    () => state.clubs.reduce((sum, club) => sum + club.players.length, 0),
    [state.clubs],
  );

  return {
    state,
    addClubs,
    importSnapshot,
    removeClub,
    setTactics,
    upsertTactic,
    clearTactics,
    addFixture,
    removeFixture,
    setPlans,
    setPlansForClub,
    setCondition,
    resetConditions,
    saveTactic,
    removeSavedTactic,
    addResult,
    removeResult,
    addTarget,
    removeTarget,
    setAutomation,
    log,
    clearLog,
    updateSettings,
    resetAll,
    playerCount,
  };
}
