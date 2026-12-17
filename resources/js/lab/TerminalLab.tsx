import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { ArrowRight, ArrowUpRight, BookOpen, Check, ChevronRight, CircleCheck, FlaskConical, Lightbulb, RotateCcw, Server, Terminal } from 'lucide-react';
import { createInitialState, getHint, getNextGoal, isLabComplete, runCommand } from './engine';
import type { LabBoot } from './types';

const difficulties = { pemula: 'Pemula', menengah: 'Menengah', lanjutan: 'Lanjutan' };

export function TerminalLab({ lab }: { lab: LabBoot }) {
    const [session, setSession] = useState(() => createInitialState(lab));
    const [command, setCommand] = useState('');
    const [hintOpen, setHintOpen] = useState(false);
    const [result, setResult] = useState<'idle' | 'success' | 'incomplete'>('idle');
    const [recallIndex, setRecallIndex] = useState<number | null>(null);
    const [draft, setDraft] = useState('');
    const [lesson, setLesson] = useState<{ id: string; title: string } | null>(
        lab.lessonId ? { id: lab.lessonId, title: lab.lessonTitle || 'Materi terkait' } : null,
    );
    const input = useRef<HTMLInputElement>(null);
    const output = useRef<HTMLDivElement>(null);
    const unique = useId();
    const ids = { mission: `${unique}-mission`, hint: `${unique}-hint`, terminal: `${unique}-terminal`, command: `${unique}-command`, note: `${unique}-note`, observation: `${unique}-observation`, success: `${unique}-success` };
    const nextGoal = getNextGoal(lab, session);
    const hint = getHint(lab, nextGoal);
    const complete = isLabComplete(lab, session);
    const remaining = lab.goals.filter(goal => !session.completed.includes(goal.id)).length;

    useEffect(() => {
        function updateLesson(event: Event) {
            const detail = (event as CustomEvent<{ lessons?: { id: string; title: string }[] }>).detail;
            const current = detail?.lessons?.find(entry => entry.id === lab.lesson_id);
            setLesson(current ? { id: current.id, title: current.title } : null);
        }
        window.addEventListener('atlas:library-change', updateLesson);
        return () => window.removeEventListener('atlas:library-change', updateLesson);
    }, [lab.lesson_id]);

    useEffect(() => {
        const region = output.current;
        if (region) region.scrollTop = region.scrollHeight;
    }, [session.history]);

    function execute(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!command.trim()) return;
        setSession(previous => runCommand(lab, previous, command));
        setCommand('');
        setRecallIndex(null);
        setDraft('');
        setResult('idle');
    }

    function recall(event: KeyboardEvent<HTMLInputElement>) {
        if (!['ArrowUp', 'ArrowDown'].includes(event.key) || !session.commandHistory.length) return;
        event.preventDefault();
        const commands = session.commandHistory;
        if (event.key === 'ArrowUp') {
            if (recallIndex === null) setDraft(command);
            const index = recallIndex === null ? commands.length - 1 : Math.max(0, recallIndex - 1);
            setRecallIndex(index);
            setCommand(commands[index]);
        } else if (recallIndex !== null) {
            if (recallIndex >= commands.length - 1) { setRecallIndex(null); setCommand(draft); }
            else { setRecallIndex(recallIndex + 1); setCommand(commands[recallIndex + 1]); }
        }
    }

    function reset() {
        setSession(createInitialState(lab));
        setCommand('');
        setHintOpen(false);
        setResult('idle');
        setRecallIndex(null);
        setDraft('');
        input.current?.focus({ preventScroll: true });
    }

    const feedback = result === 'success' && complete
        ? lab.success_message
        : result === 'incomplete'
            ? remaining > 0
                ? `Masih ada ${remaining} langkah yang perlu dicoba. ${lab.goals.find(goal => goal.id === nextGoal)?.title || 'Buka petunjuk untuk melanjutkan'}.`
                : 'Semua langkah sudah dicoba, tetapi kondisi akhir belum terpenuhi. Periksa kondisi latihan di bawah terminal.'
            : complete ? 'Semua tujuan terpenuhi. Periksa hasil untuk menuntaskan latihan.'
                : 'Coba perintahmu. Hasilnya langsung terlihat.';

    return <div className="lab-experience">
        <div className="lab-heading">
            <div><div className="eyebrow">LATIHAN TERMINAL</div><h1>{lab.title}</h1><p>{lab.summary}</p></div>
            <div className="lab-stamp"><FlaskConical aria-hidden="true" /><strong>SIMULASI</strong><span>{difficulties[lab.difficulty]} · ± {lab.duration} menit</span></div>
        </div>
        <div className="lab-workspace">
            <aside className="lab-mission" aria-labelledby={ids.mission}>
                <div className="lab-panel-heading"><h2 id={ids.mission}>Misi kamu</h2><span aria-label={`${session.completed.length} dari ${lab.goals.length} langkah selesai`}>{session.completed.length} / {lab.goals.length}</span></div>
                <ol className="lab-goals">{lab.goals.map((goal, index) => {
                    const done = session.completed.includes(goal.id);
                    return <li key={goal.id} data-state={done ? 'done' : nextGoal === goal.id ? 'current' : 'pending'} aria-current={nextGoal === goal.id ? 'step' : undefined}>
                        <span className="lab-goal-number" aria-label={done ? 'Selesai' : `Langkah ${index + 1}`}>{done ? <Check aria-hidden="true" /> : index + 1}</span><div><strong>{goal.title}</strong><p>{goal.description}</p></div>
                    </li>;
                })}</ol>
                <button className="lab-hint-toggle" type="button" aria-expanded={hintOpen} aria-controls={ids.hint} onClick={() => setHintOpen(open => !open)}><Lightbulb aria-hidden="true" />Butuh petunjuk?</button>
                {hintOpen && <div className="lab-hint" id={ids.hint}><p>{hint.text}</p>{hint.command && <><code>{hint.command}</code><button type="button" onClick={() => { setCommand(hint.command); setRecallIndex(null); input.current?.focus(); }}>Isi ke terminal <ArrowUpRight aria-hidden="true" /></button></>}</div>}
                {lesson && <div className="lab-reference"><button type="button" data-lesson={lesson.id}><BookOpen aria-hidden="true" />Baca {lesson.title}<ChevronRight aria-hidden="true" /></button></div>}
            </aside>
            <div className="lab-practice">
                <section className="lab-terminal" aria-labelledby={ids.terminal}>
                    <header><span className="lab-terminal-title" id={ids.terminal}><Terminal aria-hidden="true" />Terminal latihan</span><span className="lab-terminal-machine">atlas-lab · simulasi</span></header>
                    <div className="lab-terminal-output" ref={output} tabIndex={0} role="log" aria-label="Riwayat terminal latihan" aria-live="polite" aria-relevant="additions">
                        {session.history.map(entry => <div className="lab-terminal-entry" data-kind={entry.kind} key={entry.id}>{entry.command && <pre className="lab-terminal-command">$ {entry.command}</pre>}<pre className="lab-terminal-result">{entry.output}</pre></div>)}
                    </div>
                    <form className="lab-command-line" onSubmit={execute}>
                        <label className="lab-prompt" htmlFor={ids.command}>learner@atlas:~$</label>
                        <input className="lab-command-input" id={ids.command} ref={input} value={command} onChange={event => {setCommand(event.target.value);setRecallIndex(null);}} onKeyDown={recall} placeholder="Ketik perintah…" aria-label="Perintah terminal simulasi" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={180} enterKeyHint="send" aria-describedby={ids.note} />
                        <button className="lab-run" type="submit" aria-label="Jalankan perintah" disabled={!command.trim()}><ArrowRight aria-hidden="true" /></button>
                    </form>
                    <footer id={ids.note}><span>Ketik help untuk daftar perintah · clear untuk membersihkan</span><span>Enter menjalankan · ↑↓ riwayat</span></footer>
                </section>
                {lab.conditions.length > 0 && <section className="lab-observation" aria-labelledby={ids.observation}>
                    <div className="lab-panel-heading"><h2 id={ids.observation}>Kondisi latihan</h2><span>Berubah mengikuti perintahmu</span></div>
                    <ul className="lab-conditions">{lab.conditions.map(condition => {
                        const active = session.conditions[condition.id];
                        return <li key={condition.id} data-active={active}><Server aria-hidden="true" /><strong>{condition.label}</strong><span>{active ? 'Aktif' : 'Belum aktif'}</span></li>;
                    })}</ul>
                </section>}
            </div>
        </div>
        <footer className="lab-footer">
            <p className="lab-feedback" data-state={result === 'success' && complete ? 'success' : result === 'incomplete' ? 'error' : 'info'} role="status"><CircleCheck aria-hidden="true" /><span>{feedback}</span></p>
            <div className="lab-footer-actions"><button className="button secondary" type="button" onClick={reset}><RotateCcw aria-hidden="true" />Ulangi</button><button className="button primary" type="button" onClick={() => setResult(complete ? 'success' : 'incomplete')}>Periksa hasil<ArrowUpRight aria-hidden="true" /></button></div>
        </footer>
        {result === 'success' && complete && <section className="lab-success" aria-labelledby={ids.success}><div className="eyebrow">MISI SELESAI</div><h2 id={ids.success}>Latihan berhasil diselesaikan.</h2><p>{lab.success_message}</p><ul className="lab-outcome-list">{lab.goals.map(goal => <li key={goal.id}><Check aria-hidden="true" />{goal.title}</li>)}</ul><a className="button secondary" href={lab.backUrl}>Jelajahi lab lainnya<ArrowRight aria-hidden="true" /></a></section>}
    </div>;
}
