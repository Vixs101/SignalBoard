
import React from 'react';
import { Link } from 'react-router-dom';
import { Signal, SignalStatus } from '../types';
import { formatSTX, getPercentage } from '../constants';

interface SignalCardProps {
  signal: Signal;
}

const SignalCard: React.FC<SignalCardProps> = ({ signal }) => {
  const total = signal.supportTotal + signal.opposeTotal;
  const supportPct = getPercentage(signal.supportTotal, total);

  return (
    <Link
      to={`/signal/${signal.id}`}
      className="block bg-black border border-zinc-800 hover:border-zinc-600 p-5 mb-4 transition-colors"
    >
      <div className="flex justify-between items-start mb-3">
        <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 px-2 py-0.5 border border-zinc-800 rounded">
          {signal.category}
        </span>
        <span className={`text-[10px] font-bold uppercase tracking-wider ${!signal.isClosed ? 'text-zinc-400' : 'text-zinc-600'}`}>
          {signal.isClosed ? 'CLOSED' : 'OPEN'}
        </span>
      </div>

      <p className="text-sm md:text-base font-medium leading-snug mb-6 text-zinc-100">
        {signal.content}
      </p>

      {/* Binary Bar - Polymarket Style */}
      <div className="space-y-2">
        <div className="flex justify-between text-[11px] font-medium text-zinc-400 uppercase">
          <span>{formatSTX(signal.supportTotal)} Support</span>
          <span>{formatSTX(signal.opposeTotal)} Oppose</span>
        </div>
        <div className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden flex">
          <div
            className="h-full bg-zinc-300 transition-all duration-500"
            style={{ width: `${supportPct}%` }}
          />
          <div
            className="h-full bg-zinc-700 transition-all duration-500"
            style={{ width: `${100 - supportPct}%` }}
          />
        </div>
        <div className="flex justify-between text-[10px] mono text-zinc-500 uppercase">
          <span>{signal.supportCount} Stakes</span>
          <span>{signal.opposeCount} Stakes</span>
        </div>
      </div>
    </Link>
  );
};

export default SignalCard;
