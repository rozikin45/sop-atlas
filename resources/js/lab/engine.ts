import type { ConditionValue, LabDefinition, OutputKind } from './types';

/** Deterministic data-driven simulation. Input is matched as text and never executed. */
export interface TerminalEntry {
    id: number;
    command: string;
    output: string;
    kind: OutputKind;
}

export interface LabState {
    conditions: Record<string, boolean>;
    completed: string[];
    history: TerminalEntry[];
    commandHistory: string[];
    nextEntryId: number;
}

export const INPUT_LIMIT = 180;
const HISTORY_LIMIT = 40;
const UNSUPPORTED_SYNTAX = /[;&|<>`$\\\r\n]/;

export function normalizeCommand(input: string): string {
    const tokens = input.trim().split(/\s+/);
    if (tokens[0] === 'sudo') tokens.shift();
    return tokens.join(' ');
}

export function createInitialState(lab: LabDefinition): LabState {
    return {
        conditions: Object.fromEntries(lab.conditions.map(condition => [condition.id, condition.initial])),
        completed: [],
        history: [{ id: 1, command: '', output: lab.initial_message, kind: 'info' }],
        commandHistory: [],
        nextEntryId: 2,
    };
}

export function getNextGoal(lab: LabDefinition, state: LabState): string | null {
    return lab.goals.find(goal => !state.completed.includes(goal.id))?.id ?? null;
}

function meetsConditions(state: LabState, requirements: ConditionValue[]): boolean {
    return requirements.every(requirement =>
        Object.hasOwn(state.conditions, requirement.condition_id) && state.conditions[requirement.condition_id] === requirement.value,
    );
}

export function isLabComplete(lab: LabDefinition, state: LabState): boolean {
    return lab.goals.length > 0 && getNextGoal(lab, state) === null && meetsConditions(state, lab.success_when);
}

export function getHint(lab: LabDefinition, goalId: string | null): { text: string; command: string } {
    const goal = lab.goals.find(entry => entry.id === goalId);
    return goal
        ? { text: goal.hint || goal.description, command: goal.command }
        : { text: 'Semua langkah sudah dicoba. Periksa kondisi latihan, lalu periksa hasil.', command: '' };
}

function append(
    state: LabState,
    command: string,
    output: string,
    kind: OutputKind,
    changes: Partial<Pick<LabState, 'conditions' | 'completed'>> = {},
): LabState {
    return {
        conditions: { ...(changes.conditions ?? state.conditions) },
        completed: [...(changes.completed ?? state.completed)],
        history: [...state.history, { id: state.nextEntryId, command, output, kind }].slice(-HISTORY_LIMIT),
        commandHistory: [...state.commandHistory, command].slice(-HISTORY_LIMIT),
        nextEntryId: state.nextEntryId + 1,
    };
}

export function runCommand(lab: LabDefinition, state: LabState, input: string): LabState {
    const raw = input.trim();
    if (!raw) return state;
    const command = raw.slice(0, INPUT_LIMIT);
    if (input.length > INPUT_LIMIT) {
        return append(state, command, 'Perintah terlalu panjang. Maksimal 180 karakter.', 'error');
    }
    if (UNSUPPORTED_SYNTAX.test(input)) {
        return append(state, command, 'Jalankan satu perintah sederhana. Operator shell, pengalihan, dan substitusi tidak tersedia.', 'error');
    }
    const normalized = normalizeCommand(raw);
    if (normalized === 'clear') {
        return {
            ...state,
            conditions: { ...state.conditions },
            completed: [...state.completed],
            history: [],
            commandHistory: [...state.commandHistory, command].slice(-HISTORY_LIMIT),
        };
    }
    if (normalized === 'help') {
        const commands = [...new Set(lab.commands.flatMap(rule => rule.inputs.map(normalizeCommand)))];
        return append(state, command, ['Perintah simulasi (sudo opsional):', ...commands, 'help · clear'].join('\n'), 'info');
    }
    const candidates = lab.commands.filter(rule => rule.inputs.some(alias => normalizeCommand(alias) === normalized));
    const rule = candidates.find(candidate => meetsConditions(state, candidate.when));
    if (!rule) {
        const output = candidates.length
            ? 'Perintah ini belum dapat digunakan pada kondisi sekarang. Periksa misi atau petunjuk terlebih dahulu.'
            : 'Perintah belum tersedia dalam simulasi ini. Ketik help untuk melihat perintah.';
        return append(state, command, output, 'error');
    }
    const conditions = { ...state.conditions };
    for (const effect of rule.effects) {
        if (Object.hasOwn(conditions, effect.condition_id)) conditions[effect.condition_id] = effect.value;
    }
    const completed = lab.goals
        .filter(goal => !rule.invalidates.includes(goal.id) && (state.completed.includes(goal.id) || rule.completes.includes(goal.id)))
        .map(goal => goal.id);
    return append(state, command, rule.output, rule.kind, { conditions, completed });
}
