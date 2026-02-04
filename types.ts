export type { Signal, Stake as UserStake, UserStats, SignalSummary } from './context/StacksContext';

export enum SignalStatus {
  OPEN = 'OPEN',
  CLOSED = 'CLOSED'
}

export enum Side {
  SUPPORT = 'support',
  OPPOSE = 'oppose'
}
