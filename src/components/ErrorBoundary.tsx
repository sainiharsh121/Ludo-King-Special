import React from 'react';

/** If a screen crashes, shows a way back into the game instead of a blank page. Coins and levels stay saved. */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="w-full h-dvh flex flex-col items-center justify-center gap-4 p-6 text-center bg-[var(--ui-page)] text-ink">
        <h1 className="text-lg font-black">Something went wrong</h1>
        <p className="text-sm font-semibold text-ink/75">Your coins and levels are safe.</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-6 h-11 rounded-full bg-[var(--ui-arcade-g2)] text-sm font-black text-[var(--text-dark)] cursor-pointer"
        >
          Restart game
        </button>
      </div>
    );
  }
}
