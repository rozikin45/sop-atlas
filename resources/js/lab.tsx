import { Component, StrictMode } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { TerminalLab } from './lab/TerminalLab';
import type { LabBoot } from './lab/types';
import '../css/lab.css';

class LabErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
    state = { failed: false };

    static getDerivedStateFromError() { return { failed: true }; }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error('Atlas lab could not render.', error, info.componentStack);
    }

    render() {
        if (this.state.failed) {
            return <section className="lab-noscript" role="alert">
                <h2>Lab belum bisa dibuka.</h2>
                <p>Muat ulang halaman untuk mencoba lagi.</p>
                <a className="button secondary" href="/labs">Buka katalog lab</a>
            </section>;
        }
        return this.props.children;
    }
}

/** The same component powers public labs and the developer's unsaved preview. */
export function mountLab(container: HTMLElement, lab: LabBoot): Root {
    if (!lab || !lab.id || !Array.isArray(lab.goals) || !lab.goals.length || !Array.isArray(lab.commands) || !Array.isArray(lab.conditions) || !Array.isArray(lab.success_when)) {
        throw new Error('Skenario lab tidak lengkap.');
    }
    const root = createRoot(container, { identifierPrefix: `${container.id || 'lab-preview'}-` });
    root.render(<StrictMode><LabErrorBoundary><TerminalLab lab={lab} /></LabErrorBoundary></StrictMode>);
    return root;
}

const container = document.getElementById('atlas-lab-root');
const data = document.getElementById('atlas-data');
if (container && data) {
    try {
        const boot: { lab?: LabBoot } = JSON.parse(data.textContent || '{}');
        if (!boot.lab) throw new Error('Skenario lab belum tersedia.');
        mountLab(container, boot.lab);
    } catch (error) {
        container.textContent = 'Lab belum bisa dibuka. Muat ulang halaman atau buka katalog lab.';
        container.setAttribute('role', 'alert');
        console.error('Atlas lab could not start.', error);
    }
}
