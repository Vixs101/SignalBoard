import React from 'react';
import { UserStats } from '../types';
import { useSignalBoard } from '../context/StacksContext';
import { formatSTX } from '../constants';

const Profile: React.FC = () => {
  const { address, userStakes: userStakesMap, userStats } = useSignalBoard();

  const stats: UserStats = userStats || {
    signalsCreated: 0,
    totalStaked: 0,
    totalWon: 0,
    totalLost: 0,
    stakesPlaced: 0,
    stakesWon: 0
  };

  const userStakesList = Array.from(userStakesMap.entries()).map(([id, stake]) => ({
    ...stake,
    signalId: id
  }));

  const StatBox = ({ label, value, subLabel }: { label: string, value: string | number, subLabel?: string }) => (
    <div className="bg-black border border-zinc-800 p-6 flex flex-col justify-between aspect-square">
      <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">{label}</span>
      <div className="space-y-1">
        <span className="text-2xl mono font-bold block">{value}</span>
        {subLabel && <span className="text-[9px] uppercase text-zinc-500 tracking-tight">{subLabel}</span>}
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tighter mb-2 uppercase">User Stats Panel</h1>
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${address ? 'bg-green-500' : 'bg-red-500'} animate-pulse`}></span>
          <p className="text-xs text-zinc-400 mono uppercase tracking-tight">{address || 'NOT CONNECTED'}</p>
        </div>
      </header>

      {/* 6. User Stats Panel */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatBox label="Signals Created" value={stats.signalsCreated} />
        <StatBox label="Stakes Placed" value={stats.stakesPlaced} />
        <StatBox label="Total STX Staked" value={formatSTX(stats.totalStaked)} />
        <StatBox label="Stakes Won" value={stats.stakesWon} subLabel="Successful Predictions" />
        <StatBox label="Total STX Won" value={formatSTX(stats.totalWon)} />
        <StatBox label="Total STX Lost" value={formatSTX(stats.totalLost)} />
      </div>

      <div className="mt-12">
        <h2 className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-600 mb-6 underline underline-offset-8">Engagement Record</h2>
        <div className="border border-zinc-900 rounded-sm divide-y divide-zinc-900 overflow-hidden">
          {userStakesList.length === 0 ? (
            <div className="p-8 text-center text-[10px] text-zinc-700 uppercase tracking-widest">No recent transactions indexed.</div>
          ) : (
            userStakesList.map((stake, i) => (
              <div key={i} className="p-4 flex justify-between items-center bg-zinc-950/20">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-zinc-500 uppercase">SIGNAL_ID: {stake.signalId}</span>
                  <p className="text-[11px] mono uppercase text-zinc-300">STAKED {formatSTX(stake.amount)} ON {stake.side}</p>
                </div>
                <span className="text-[10px] uppercase font-bold text-zinc-600">{stake.claimed ? 'CLAIMED' : 'ACTIVE'}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default Profile;
