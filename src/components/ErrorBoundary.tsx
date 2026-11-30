// src/components/ErrorBoundary.tsx
import { Component, type ReactNode } from 'react';

export class ErrorBoundary extends Component<
    { children: ReactNode },
    { error: Error | null }
> {
    state = { error: null as Error | null };
    static getDerivedStateFromError(error: Error) { return { error }; }
    render() {
        if (this.state.error) {
            return (
                <div className="fixed inset-0 flex items-center justify-center bg-neutral-950 p-8 text-white">
                    <div className="max-w-md">
                        <h1 className="mb-2 text-lg font-semibold">Something broke</h1>
                        <pre className="whitespace-pre-wrap text-xs text-neutral-400">
                            {this.state.error.message}
                        </pre>
                        <button
                            onClick={() => location.reload()}
                            className="mt-4 rounded-md bg-white px-3 py-1.5 text-sm text-black"
                        >
                            Reload
                        </button>
                    </div>
                </div>
            );
        }
        return this.props.children;
    }
}