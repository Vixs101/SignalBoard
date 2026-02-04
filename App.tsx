
import React, { useState, useEffect } from 'react';
import { Routes, Route, Link, useLocation } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import CreateSignal from './pages/CreateSignal';
import SignalDetail from './pages/SignalDetail';
import Profile from './pages/Profile';
import { useSignalBoard } from './context/StacksContext';

const App: React.FC = () => {
  const { address, connectWallet, disconnectWallet, formatAddress } = useSignalBoard();
  const location = useLocation();

  const handleAuth = () => {
    if (address) {
      disconnectWallet();
    } else {
      connectWallet();
    }
  };

  return (
    <div className="min-h-screen bg-black text-white selection:bg-white selection:text-black">
      {/* Top Navigation - Friend.tech style discipline */}
      <nav className="sticky top-0 z-50 bg-black border-b border-zinc-800 backdrop-blur-md">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link to="/" className="font-bold tracking-tight text-lg">SIGNALBOARD</Link>
          <div className="flex items-center gap-6 text-sm font-medium">
            <Link to="/" className={location.pathname === '/' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}>BOARD</Link>
            <Link to="/create" className={location.pathname === '/create' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}>NEW</Link>
            <Link to="/profile" className={location.pathname === '/profile' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}>STATS</Link>
            <button
              onClick={handleAuth}
              className="mono text-xs px-2 py-1 bg-zinc-900 border border-zinc-800 rounded hover:bg-zinc-800 transition-colors"
            >
              {address ? formatAddress(address) : 'CONNECT WALKET'}
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-xl mx-auto px-4 py-8">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/create" element={<CreateSignal />} />
          <Route path="/signal/:id" element={<SignalDetail />} />
          <Route path="/profile" element={<Profile />} />
        </Routes>
      </main>

      {/* Contract Warning / Helper (Polymarket style footer) */}
      <footer className="max-w-xl mx-auto px-4 py-12 border-t border-zinc-900 text-[10px] text-zinc-600 uppercase tracking-widest leading-relaxed">
        SignalBoard is a capital-weighted market. Outcomes are determined by STX staking.
        Transactions are final and executed on the Stacks blockchain. No refunds for incorrect stakes.
      </footer>
    </div>
  );
};

export default App;
