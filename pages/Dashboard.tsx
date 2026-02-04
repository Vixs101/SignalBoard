import React from 'react';
import { useSignalBoard } from '../context/StacksContext';
import SignalCard from '../components/SignalCard';

const Dashboard: React.FC = () => {
  const { signals, isLoading, error } = useSignalBoard();

  if (isLoading && signals.length === 0) {
    return (
      <div className="p-12 text-center text-zinc-600 uppercase text-xs tracking-widest animate-pulse">
        Loading signals from Stacks...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-12 border border-red-900/30 text-center text-red-500 uppercase text-xs tracking-widest">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tighter mb-2">SIGNAL BOARD</h1>
        <p className="text-sm text-zinc-500 max-w-md uppercase tracking-tight">
          Browse active signals. Verify truth through capital commitment.
        </p>
      </header>

      <div className="grid gap-2">
        {signals.length === 0 ? (
          <div className="p-12 border border-zinc-800 text-center text-zinc-600 uppercase text-xs tracking-widest">
            No signals found in contract state.
          </div>
        ) : (
          signals.map(signal => (
            <SignalCard key={signal.id} signal={signal} />
          ))
        )}
      </div>
    </div>
  );
};

export default Dashboard;
