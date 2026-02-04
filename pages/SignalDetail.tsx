import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Side, SignalSummary } from '../types';
import { useSignalBoard } from '../context/StacksContext';
import { formatSTX, getPercentage, MIN_STAKE } from '../constants';

const SignalDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    signals,
    userStakes,
    address,
    stake,
    closeSignal,
    claimPayout,
    withdrawStake,
    getSignalSummary
  } = useSignalBoard();

  const signalId = parseInt(id || '0');
  const signal = signals.find(s => s.id === signalId);
  const userStake = userStakes.get(signalId);

  const [stakeAmount, setStakeAmount] = useState<string>(MIN_STAKE.toString());
  const [selectedSide, setSelectedSide] = useState<Side>(Side.SUPPORT);
  const [isStaking, setIsStaking] = useState(false);
  const [isResolving, setIsResolving] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [summary, setSummary] = useState<SignalSummary | null>(null);

  React.useEffect(() => {
    if (signal) {
      getSignalSummary(signal.id).then(setSummary);
    }
  }, [signal, getSignalSummary]);

  if (!signal) {
    return (
      <div className="text-center py-20">
        <p className="text-zinc-600 uppercase tracking-widest text-xs">Signal not found in contract state.</p>
        <button onClick={() => navigate('/')} className="mt-4 text-white uppercase text-xs underline">Back to Board</button>
      </div>
    );
  }

  const userHasStaked = !!userStake;
  const isCreator = address === signal.creator;
  const isClosed = signal.isClosed; // Was signal.status === SignalStatus.CLOSED
  const canStake = !isClosed && !isCreator && !userHasStaked;
  const canClose = summary?.canClose ?? false;

  const handleStake = async () => {
    const amount = parseFloat(stakeAmount);
    if (isNaN(amount) || amount < MIN_STAKE || !address) return;

    setIsStaking(true);
    try {
      await stake(signal.id, amount, selectedSide);
    } catch (e) {
      console.error("Stake failed", e);
    } finally {
      setIsStaking(false);
    }
  };

  const handleClose = async () => {
    setIsResolving(true);
    try {
      await closeSignal(signal.id);
    } catch (e) {
      console.error("Close failed", e);
    } finally {
      setIsResolving(false);
    }
  };

  const handleWithdraw = async () => {
    setIsWithdrawing(true);
    try {
      await withdrawStake(signal.id);
    } catch (e) {
      console.error("Withdraw failed", e);
    } finally {
      setIsWithdrawing(false);
    }
  };

  const handleClaim = async () => {
    setIsClaiming(true);
    try {
      await claimPayout(signal.id);
    } catch (e) {
      console.error("Claim failed", e);
    } finally {
      setIsClaiming(false);
    }
  };

  const total = signal.supportTotal + signal.opposeTotal;
  const supportPct = getPercentage(signal.supportTotal, total);

  const MetadataRow = ({ label, value, mono = false }: { label: string, value: string | number, mono?: boolean }) => (
    <div className="flex justify-between py-3 border-b border-zinc-900 last:border-0">
      <span className="text-[10px] uppercase font-bold text-zinc-600 tracking-widest">{label}</span>
      <span className={`text-[11px] uppercase font-medium text-zinc-300 ${mono ? 'mono' : ''}`}>{value}</span>
    </div>
  );

  return (
    <div className="space-y-8">
      {/* 3. Signal Detail Page Info */}
      <section className="bg-black border border-zinc-800 p-6">
        <div className="flex justify-between mb-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 px-2 py-0.5 border border-zinc-800 rounded">
            {signal.category}
          </span>
          <span className={`text-[10px] font-bold uppercase tracking-wider ${isClosed ? 'text-zinc-600' : 'text-white'}`}>
            {isClosed ? 'CLOSED' : 'OPEN'}
          </span>
        </div>

        <h1 className="text-xl md:text-2xl font-bold leading-tight mb-8">
          {signal.content}
        </h1>

        <div className="space-y-1">
          <MetadataRow label="Signal ID" value={signal.id} mono />
          <MetadataRow label="Creator" value={signal.creator} mono />
          <MetadataRow label="Created Block" value={signal.createdBlock} mono />
          <MetadataRow label="Min Close Block" value={signal.minCloseBlock} mono />
          <MetadataRow label="Support Total" value={formatSTX(signal.supportTotal)} />
          <MetadataRow label="Oppose Total" value={formatSTX(signal.opposeTotal)} />
          {isClosed && <MetadataRow label="Winning Side" value={signal.winningSide || 'N/A'} />}
        </div>
      </section>

      {/* Binary Bar visualization */}
      <div className="bg-black border border-zinc-800 p-6">
        <div className="flex justify-between text-[11px] font-bold text-zinc-400 uppercase mb-3">
          <span>{supportPct.toFixed(1)}% Support</span>
          <span>{(100 - supportPct).toFixed(1)}% Oppose</span>
        </div>
        <div className="h-4 w-full bg-zinc-900 rounded-sm overflow-hidden flex border border-zinc-800">
          <div className="h-full bg-zinc-100" style={{ width: `${supportPct}%` }} />
          <div className="h-full bg-zinc-700" style={{ width: `${100 - supportPct}%` }} />
        </div>
      </div>

      <div className="grid md:grid-cols-1 gap-8">
        {/* 4. Stake Action Panel */}
        {!isClosed && (
          <section className={`bg-black border p-6 transition-colors ${canStake ? 'border-zinc-800' : 'border-zinc-900 opacity-50'}`}>
            <h2 className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500 mb-6 underline underline-offset-8">Stake Action Panel</h2>

            <div className="space-y-6">
              {/* Refactored Side Selector */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-zinc-950 border border-zinc-900 rounded-sm">
                <button
                  onClick={() => setSelectedSide(Side.SUPPORT)}
                  className={`py-4 text-[11px] font-black uppercase tracking-[0.15em] transition-all border ${selectedSide === Side.SUPPORT
                    ? 'bg-white text-black border-white shadow-[0_0_15px_rgba(255,255,255,0.15)]'
                    : 'text-zinc-600 border-transparent hover:text-zinc-400'
                    }`}
                  disabled={!canStake}
                >
                  Support
                </button>
                <button
                  onClick={() => setSelectedSide(Side.OPPOSE)}
                  className={`py-4 text-[11px] font-black uppercase tracking-[0.15em] transition-all border ${selectedSide === Side.OPPOSE
                    ? 'bg-white text-black border-white shadow-[0_0_15px_rgba(255,255,255,0.15)]'
                    : 'text-zinc-600 border-transparent hover:text-zinc-400'
                    }`}
                  disabled={!canStake}
                >
                  Oppose
                </button>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Stake Amount (STX)</label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.1"
                    min={MIN_STAKE}
                    value={stakeAmount}
                    onChange={(e) => setStakeAmount(e.target.value)}
                    disabled={!canStake}
                    className="w-full bg-black border border-zinc-800 p-4 text-white mono focus:outline-none focus:border-white transition-colors"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] mono text-zinc-500">STX</span>
                </div>
                <div className="flex justify-between items-center text-[10px] text-zinc-600 uppercase">
                  <span>Minimum Stake: {MIN_STAKE} STX</span>
                  {parseFloat(stakeAmount) > 0 && <span>EST. PAYOUT: {formatSTX(parseFloat(stakeAmount) * 1.8)}</span>}
                </div>
              </div>

              {/* Dynamic Primary CTA */}
              <button
                onClick={handleStake}
                disabled={!canStake || isStaking || parseFloat(stakeAmount) < MIN_STAKE}
                className={`w-full py-5 text-xs font-black uppercase tracking-[0.2em] transition-all border ${!canStake || isStaking
                  ? 'bg-zinc-900 text-zinc-700 border-zinc-800 cursor-not-allowed'
                  : 'bg-white text-black border-white hover:bg-zinc-200 shadow-[0_0_30px_rgba(255,255,255,0.1)]'
                  }`}
              >
                {isStaking
                  ? 'BROADCASTING...'
                  : selectedSide === Side.SUPPORT
                    ? 'Stake on Support'
                    : 'Stake on Oppose'}
              </button>

              <div className="text-[9px] text-zinc-600 uppercase leading-relaxed text-center font-medium tracking-tight px-4">
                {isCreator
                  ? "SIGNATURE REJECTED: Creator accounts cannot stake."
                  : userHasStaked
                    ? "LIMIT REACHED: One position per signal per wallet address."
                    : "PROTOCOL NOTICE: Capital lockup begins immediately upon confirmation."}
              </div>
            </div>
          </section>
        )}

        {/* 5. Signal Resolution Panel */}
        <section className="bg-black border border-zinc-800 p-6">
          <h2 className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500 mb-6 underline underline-offset-8">Signal Resolution</h2>

          <div className="space-y-4">
            {isCreator && !isClosed && (
              <div className="space-y-4">
                <div className={`p-4 border ${canClose ? 'border-zinc-700 bg-zinc-950' : 'border-zinc-900 bg-black'} rounded-sm`}>
                  <p className="text-[10px] uppercase text-zinc-500 mb-2 font-bold tracking-tight">Contract State: Can Close</p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed uppercase tracking-tight">
                    {canClose
                      ? "The minimum lock period has elapsed. You may now resolve this signal to its current lead outcome."
                      : `Signal is locked until block ${signal.minCloseBlock}. Estimated ~1 day from creation.`}
                  </p>
                </div>
                <button
                  onClick={handleClose}
                  disabled={!canClose || isResolving}
                  className={`w-full py-4 text-xs font-bold uppercase tracking-widest transition-all ${!canClose || isResolving ? 'bg-zinc-900 text-zinc-700 border border-zinc-800' : 'bg-white text-black'
                    }`}
                >
                  {isResolving ? 'PROCESSING RESOLUTION...' : 'Close Signal'}
                </button>
              </div>
            )}

            {userStake && (
              <div className="p-5 border border-zinc-800 bg-zinc-950/30 rounded-sm">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-[10px] uppercase font-bold text-zinc-500">Your Active Stake</span>
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 border rounded ${userStake.side === Side.SUPPORT ? 'border-zinc-600 text-zinc-300' : 'border-zinc-800 text-zinc-500'}`}>
                    {userStake.side}
                  </span>
                </div>
                <div className="flex justify-between items-end mb-6">
                  <span className="text-xl mono font-bold">{formatSTX(userStake.amount)}</span>
                  <span className="text-[10px] uppercase text-zinc-600">STAKED CAPITAL</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    disabled={isClosed || isWithdrawing}
                    onClick={handleWithdraw}
                    className={`py-3 text-[10px] font-bold uppercase tracking-widest border transition-all ${isClosed || isWithdrawing ? 'border-zinc-900 text-zinc-700' : 'border-zinc-700 text-zinc-400 hover:text-zinc-200'
                      }`}
                  >
                    {isWithdrawing ? 'Withdrawing...' : 'Withdraw Stake'}
                  </button>
                  <button
                    disabled={!isClosed || userStake.claimed || signal.winningSide !== userStake.side || isClaiming}
                    onClick={handleClaim}
                    className={`py-3 text-[10px] font-bold uppercase tracking-widest border transition-all ${!isClosed || userStake.claimed || signal.winningSide !== userStake.side || isClaiming
                      ? 'border-zinc-900 text-zinc-700'
                      : 'bg-white text-black border-white'
                      }`}
                  >
                    {isClaiming ? 'Claiming...' : (userStake.claimed ? 'Claimed' : 'Claim Payout')}
                  </button>
                </div>
              </div>
            )}

            {!isCreator && !userHasStaked && (
              <div className="py-12 text-center text-[10px] text-zinc-600 uppercase tracking-widest">
                No active engagement found for this wallet.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default SignalDetail;
