
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CATEGORIES } from '../constants';
import { useSignalBoard } from '../context/StacksContext';

const CreateSignal: React.FC = () => {
  const [content, setContent] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();
  const { createSignal, address } = useSignalBoard();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content || !address) return;

    setIsSubmitting(true);

    try {
      await createSignal(content, category);
      // We probably don't need to navigate immediately if the context reloads signals, 
      // but typically user wants to see the list. 
      // The createSignal in context resolves after transaction is broadcasted (or finished if using await?).
      // In StacksContext, createSignal calls openContractCall with onFinish.
      // It resolves in onFinish.
      // So we can navigate.
      navigate('/');
    } catch (e) {
      console.error("Failed to create signal", e);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tighter mb-2">CREATE SIGNAL</h1>
        <p className="text-sm text-zinc-500 uppercase tracking-tight">
          Publish a verifiable statement to the market.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Signal Content</label>
          <textarea
            required
            maxLength={280}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full bg-black border border-zinc-800 p-4 text-white focus:outline-none focus:border-white transition-colors h-32 resize-none"
            placeholder="What signal are you publishing?"
          />
          <div className="flex justify-between items-center text-[10px] mono text-zinc-600">
            <span>CONTENT → CONTENT</span>
            <span>{content.length} / 280</span>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full bg-black border border-zinc-800 p-4 text-white focus:outline-none focus:border-white transition-colors appearance-none"
          >
            {CATEGORIES.map(cat => (
              <option key={cat} value={cat}>{cat.toUpperCase()}</option>
            ))}
          </select>
        </div>

        <div className="p-4 bg-zinc-950 border border-zinc-900">
          <p className="text-[11px] text-zinc-400 leading-relaxed uppercase tracking-tight">
            <span className="text-zinc-200 font-bold block mb-1">CONTRACT BEHAVIOR:</span>
            Signals remain open for a minimum of ~1 day (144 blocks). You cannot stake on your own signals. Payouts are distributed to the winning side after resolution.
          </p>
        </div>

        <button
          type="submit"
          disabled={isSubmitting || !address || !content}
          className={`w-full py-4 text-sm font-bold uppercase tracking-widest transition-all ${isSubmitting || !address || !content
            ? 'bg-zinc-900 text-zinc-600 cursor-not-allowed border border-zinc-800'
            : 'bg-white text-black hover:bg-zinc-200'
            }`}
        >
          {isSubmitting ? 'BROADCASTING...' : 'CREATE SIGNAL'}
        </button>
      </form>
    </div>
  );
};

export default CreateSignal;
