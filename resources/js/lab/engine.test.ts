import { describe, expect, it } from 'vitest';
import seed from '../../data/labs.json';
import { createInitialState, getHint, getNextGoal, isLabComplete, normalizeCommand, runCommand } from './engine';
import type { LabState } from './engine';
import type { LabDefinition } from './types';

const nginx = seed.labs.find(lab => lab.id === 'repair-nginx') as LabDefinition;
const execute = (lab: LabDefinition, commands: string[], state = createInitialState(lab)) => commands.reduce((current, command) => runCommand(lab, current, command), state);
const finish = () => execute(nginx, ['systemctl status nginx', 'nginx -t', 'sudo systemctl start nginx', 'curl -I http://atlas.local']);

const git: LabDefinition = {
    id: 'dasar-git', title: 'Dasar Git', summary: 'Buat repositori dan rekam perubahan.', category_id: 'tools', lesson_id: null,
    difficulty: 'pemula', duration: 7, published: false, initial_message: 'Direktori proyek belum memiliki repositori.', success_message: 'Commit pertama tersimpan.',
    conditions: [{ id: 'initialized', label: 'Repositori tersedia', initial: false }, { id: 'committed', label: 'Commit tersimpan', initial: false }],
    goals: [
        { id: 'initialize', title: 'Buat repositori', description: 'Inisialisasi proyek.', hint: 'Mulai dengan git init.', command: 'git init' },
        { id: 'commit', title: 'Rekam perubahan', description: 'Buat commit pertama.', hint: 'Gunakan git commit.', command: 'git commit -m awal' },
    ],
    commands: [
        { inputs: ['git init'], output: 'Initialized empty Git repository', kind: 'success', when: [], effects: [{ condition_id: 'initialized', value: true }], completes: ['initialize'], invalidates: [] },
        { inputs: ['git commit -m awal'], output: 'Commit pertama tersimpan', kind: 'success', when: [{ condition_id: 'initialized', value: true }], effects: [{ condition_id: 'committed', value: true }], completes: ['commit'], invalidates: [] },
        { inputs: ['git reset'], output: 'Commit dibatalkan', kind: 'info', when: [], effects: [{ condition_id: 'committed', value: false }], completes: [], invalidates: ['commit'] },
    ],
    success_when: [{ condition_id: 'initialized', value: true }, { condition_id: 'committed', value: true }],
};

function freezeState(state: LabState): LabState {
    Object.freeze(state.conditions);
    state.history.forEach(Object.freeze);
    Object.freeze(state.history); Object.freeze(state.completed); Object.freeze(state.commandHistory);
    return Object.freeze(state);
}

describe('Data-driven terminal simulator', () => {
    it('preserves the existing Nginx walkthrough, hints, and HTTP failure', () => {
        const initial = createInitialState(nginx);
        expect(initial.conditions.running).toBe(false);
        expect(getNextGoal(nginx, initial)).toBe('status');
        expect(getHint(nginx, 'config').command).toBe('nginx -t');
        const failure = runCommand(nginx, initial, 'curl -I http://atlas.local');
        expect(failure.completed).not.toContain('http');
        expect(failure.history.at(-1)?.kind).toBe('error');
        expect(failure.history.at(-1)?.output).toContain('Failed to connect');
        const complete = finish();
        expect(complete.completed).toEqual(['status', 'config', 'start', 'http']);
        expect(complete.conditions.running).toBe(true);
        expect(complete.history.at(-1)?.output).toContain('200 OK');
        expect(getNextGoal(nginx, complete)).toBeNull();
        expect(isLabComplete(nginx, complete)).toBe(true);
    });

    it('supports arbitrary new scenarios without changing the engine', () => {
        const complete = execute(git, ['git init', 'git commit -m awal']);
        expect(complete.completed).toEqual(['initialize', 'commit']);
        expect(complete.conditions).toEqual({ initialized: true, committed: true });
        expect(isLabComplete(git, complete)).toBe(true);
        expect(createInitialState(nginx).conditions).toEqual({ running: false });
    });

    it('blocks known commands until their conditions are met without applying effects', () => {
        const state = runCommand(git, createInitialState(git), 'git commit -m awal');
        expect(state.completed).toEqual([]);
        expect(state.conditions).toEqual({ initialized: false, committed: false });
        expect(state.history.at(-1)?.output).toContain('kondisi sekarang');
    });

    it('uses the first matching conditional rule and ignores rules for other states', () => {
        const initial = runCommand(nginx, createInitialState(nginx), 'systemctl status nginx');
        expect(initial.history.at(-1)?.output).toContain('inactive (dead)');
        const running = execute(nginx, ['systemctl start nginx', 'systemctl status nginx']);
        expect(running.history.at(-1)?.output).toContain('active (running)');
    });

    it('requires every goal and every final condition, including false conditions', () => {
        const partial = execute(nginx, ['systemctl start nginx', 'curl -I http://localhost']);
        expect(isLabComplete(nginx, partial)).toBe(false);
        const inconsistent = { ...finish(), conditions: { running: false } };
        expect(isLabComplete(nginx, inconsistent)).toBe(false);
        const falseGoal = { ...git, success_when: [{ condition_id: 'committed', value: false }] };
        const final = { ...createInitialState(falseGoal), completed: ['initialize', 'commit'] };
        expect(isLabComplete(falseGoal, final)).toBe(true);
        expect(isLabComplete({ ...git, goals: [] }, createInitialState(git))).toBe(false);
    });

    it('invalidates completed checks on stop and restart, requiring fresh verification', () => {
        const stopped = runCommand(nginx, finish(), 'service nginx stop');
        expect(stopped.completed).toEqual(['status', 'config']);
        expect(stopped.conditions.running).toBe(false);
        expect(isLabComplete(nginx, stopped)).toBe(false);
        const restarted = runCommand(nginx, finish(), 'systemctl restart nginx');
        expect(restarted.completed).not.toContain('http');
        expect(isLabComplete(nginx, restarted)).toBe(false);
        expect(isLabComplete(nginx, runCommand(nginx, restarted, 'curl -I http://localhost'))).toBe(true);
        const resetGit = runCommand(git, execute(git, ['git init', 'git commit -m awal']), 'git reset');
        expect(resetGit.completed).toEqual(['initialize']);
        expect(isLabComplete(git, resetGit)).toBe(false);
    });

    it('accepts only exact aliases with normalized spacing and a single optional sudo', () => {
        expect(normalizeCommand('  sudo   nginx  -t ')).toBe('nginx -t');
        const state = execute(nginx, ['sudo service nginx status', 'sudo nginx -t', 'service nginx restart', 'sudo curl --head http://localhost/']);
        expect(isLabComplete(nginx, state)).toBe(true);
        expect(runCommand(nginx, state, 'systemctl status nginx.service').history.at(-1)?.output).toContain('active (running)');
    });

    it.each([
        'curl -i http://atlas.local', 'curl -I https://atlas.local', 'curl -I http://localhost.evil',
        'curl -I http://localhost extra', 'nginx -T', 'systemctl reload nginx',
        'systemctl start nginx; curl -I http://atlas.local', 'systemctl start nginx && nginx -t',
        'nginx -t | cat', 'nginx -t > output', 'systemctl start $(echo nginx)',
        'systemctl start `echo nginx`', 'echo ${HOME}', 'nginx -t\nsystemctl start nginx',
        '\nnginx -t', 'nginx -t\n', 'nginx -t\\', 'sudo sudo systemctl start nginx', 'rm -rf /',
    ])('rejects unsupported or compound input: %s', input => {
        const state = runCommand(nginx, createInitialState(nginx), input);
        expect(state.conditions.running).toBe(false);
        expect(state.completed).toEqual([]);
        expect(state.history.at(-1)?.kind).toBe('error');
    });

    it('never mutates previous state or the scenario definition', () => {
        const state = freezeState(createInitialState(git));
        const original = JSON.stringify(state); const definition = JSON.stringify(git);
        const next = runCommand(git, state, 'git init');
        expect(JSON.stringify(state)).toBe(original); expect(JSON.stringify(git)).toBe(definition);
        expect(next.conditions).not.toBe(state.conditions); expect(next.completed).not.toBe(state.completed);
        expect(next.history).not.toBe(state.history); expect(next.commandHistory).not.toBe(state.commandHistory);
    });

    it('bounds terminal and recall history and keeps entry IDs stable across clear', () => {
        let state = createInitialState(git);
        for (let index = 0; index < 55; index++) state = runCommand(git, state, 'help');
        expect(state.history).toHaveLength(40); expect(state.commandHistory).toHaveLength(40);
        expect(state.history[0].id).toBe(17); expect(state.history.at(-1)?.id).toBe(56);
        const clear = runCommand(git, freezeState(state), 'clear');
        expect(clear.history).toEqual([]); expect(clear.commandHistory).toHaveLength(40);
        expect(runCommand(git, clear, 'git init').history.at(-1)?.id).toBe(57);
    });

    it('preserves completed work on clear and produces fresh states, hints, and help text', () => {
        const before = freezeState(finish()); const cleared = runCommand(nginx, before, 'clear');
        expect(isLabComplete(nginx, cleared)).toBe(true); expect(cleared.history).toEqual([]);
        expect(runCommand(git, createInitialState(git), 'help').history.at(-1)?.output).toContain('git init');
        expect(runCommand(git, createInitialState(git), 'help').history.at(-1)?.output).not.toContain('nginx');
        const state = createInitialState(git); state.conditions.initialized = true;
        expect(createInitialState(git).conditions.initialized).toBe(false);
        const hint = getHint(git, 'initialize'); hint.text = 'modified';
        expect(getHint(git, 'initialize').text).not.toBe('modified'); expect(getHint(git, null).command).toBe('');
        expect(runCommand(git, state, '  ')).toBe(state);
    });

    it('caps input and stored commands at 180 characters', () => {
        const state = runCommand(git, createInitialState(git), 'x'.repeat(181));
        expect(state.history.at(-1)?.kind).toBe('error'); expect(state.history.at(-1)?.output).toContain('180');
        expect(state.history.at(-1)?.command).toHaveLength(180); expect(state.commandHistory.at(-1)).toHaveLength(180);
        expect(state.completed).toEqual([]);
    });
});
