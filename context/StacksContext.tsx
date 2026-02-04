import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { connect, disconnect, isConnected, getLocalStorage, openContractCall } from "@stacks/connect"
import { STACKS_MAINNET, STACKS_TESTNET } from '@stacks/network';
import {
    fetchCallReadOnlyFunction,
    cvToJSON,
    cvToValue,
    uintCV,
    principalCV,
    stringUtf8CV,
    stringAsciiCV,
    PostConditionMode,
    Pc
} from '@stacks/transactions'

const USE_TESTNET = import.meta.env.VITE_USE_TESTNET === 'true';
const NETWORK = USE_TESTNET ? STACKS_TESTNET : STACKS_MAINNET;
const NETWORK_NAME = USE_TESTNET ? 'testnet' : 'mainnet';
const API_BASE_URL = USE_TESTNET
    ? 'https://api.testnet.hiro.so'
    : 'https://api.mainnet.hiro.so';

const CONTRACT_ADDRESS = 'ST271YXGFQ29048X78A0WCVYRVG8KWHT0R976DXEE'
const CONTRACT_NAME = 'SignalBoard'

// Constants from contract
const MIN_STAKE = 0.1; // 0.1 STX minimum
const PLATFORM_FEE = 100; // 1% (100/10000)
const FEE_DENOMINATOR = 10000;
const MIN_DURATION_BLOCKS = 144; // ~1 day minimum before close

export interface Signal {
    id: number;
    creator: string;
    content: string;
    category: string;
    createdBlock: number;
    closedAt: number | null;
    minCloseBlock: number;
    supportTotal: number; // in STX
    opposeTotal: number; // in STX
    supportCount: number;
    opposeCount: number;
    isClosed: boolean;
    winningSide: 'support' | 'oppose' | null;
}

export interface Stake {
    amount: number; // in STX
    side: 'support' | 'oppose';
    stakedAt: number;
    claimed: boolean;
}

export interface UserStats {
    signalsCreated: number;
    totalStaked: number; // in STX
    totalWon: number; // in STX
    totalLost: number; // in STX
    stakesPlaced: number;
    stakesWon: number;
}

export interface SignalSummary {
    id: number;
    creator: string;
    content: string;
    category: string;
    createdBlock: number;
    supportTotal: number; // in STX
    opposeTotal: number; // in STX
    totalStaked: number; // in STX
    supportPercentage: number;
    supportCount: number;
    opposeCount: number;
    isClosed: boolean;
    winningSide: string | null;
    canClose: boolean;
}

export interface PayoutCalculation {
    isWinner: boolean;
    stakeAmount: number; // in STX
    winnings: number; // in STX
    totalPayout: number; // in STX
    claimed: boolean;
}

export enum ContractError {
    ERR_INVALID_SIGNAL = 100,
    ERR_SIGNAL_NOT_FOUND = 101,
    ERR_UNAUTHORIZED = 102,
    ERR_ALREADY_CLOSED = 103,
    ERR_SIGNAL_ACTIVE = 104,
    ERR_INVALID_AMOUNT = 105,
    ERR_ALREADY_STAKED = 106,
    ERR_NO_STAKE = 107,
    ERR_INVALID_SIDE = 108,
    ERR_TOO_EARLY = 109,
    ERR_CANNOT_STAKE_OWN = 110,
}

interface SignalBoardContextType {
    connected: boolean;
    address: string | null;
    balance: number | null;
    isLoading: boolean;
    error: string | null;
    signals: Signal[];
    userSignals: Signal[];
    userStakes: Map<number, Stake>;
    userStats: UserStats | null;
    network: typeof NETWORK;
    networkName: typeof NETWORK_NAME;
    connectWallet: () => Promise<void>;
    disconnectWallet: () => void;
    fetchBalance: () => Promise<void>;
    formatAddress: (address: string | null) => string;
    // Read functions
    getSignal: (signalId: number) => Promise<Signal | null>;
    getSignalCount: () => Promise<number>;
    getStake: (signalId: number, staker?: string) => Promise<Stake | null>;
    getUserStats: (user?: string) => Promise<UserStats>;
    getSignalSummary: (signalId: number) => Promise<SignalSummary | null>;
    calculatePayout: (signalId: number, staker?: string) => Promise<PayoutCalculation | null>;
    fetchAllSignals: () => Promise<void>;
    fetchUserSignals: () => Promise<void>;
    fetchUserStakes: () => Promise<void>;
    fetchUserStats: () => Promise<void>;
    // Write functions
    createSignal: (content: string, category: string) => Promise<void>;
    stake: (signalId: number, amount: number, side: 'support' | 'oppose') => Promise<void>;
    closeSignal: (signalId: number) => Promise<void>;
    claimPayout: (signalId: number) => Promise<void>;
    withdrawStake: (signalId: number) => Promise<void>;
    // Constants
    MIN_STAKE: number;
    PLATFORM_FEE: number;
    FEE_DENOMINATOR: number;
    MIN_DURATION_BLOCKS: number;
}

const SignalBoardContext = createContext<SignalBoardContextType | undefined>(undefined);

export const useSignalBoard = (): SignalBoardContextType => {
    const context = useContext(SignalBoardContext);
    if (!context) {
        throw new Error('useSignalBoard must be used within a SignalBoardProvider');
    }
    return context;
};

interface SignalBoardProviderProps {
    children: ReactNode;
}

export const SignalBoardProvider: React.FC<SignalBoardProviderProps> = ({ children }) => {
    const [connected, setConnected] = useState(false);
    const [address, setAddress] = useState<string | null>(null);
    const [balance, setBalance] = useState<number | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [signals, setSignals] = useState<Signal[]>([]);
    const [userSignals, setUserSignals] = useState<Signal[]>([]);
    const [userStakes, setUserStakes] = useState<Map<number, Stake>>(new Map());
    const [userStats, setUserStats] = useState<UserStats | null>(null);

    // Check if wallet is already connected on mount
    useEffect(() => {
        checkConnection();
    }, []);

    // Fetch balance when address changes
    useEffect(() => {
        if (address) {
            fetchBalance();
        }
    }, [address]);

    // Fetch signals on mount
    useEffect(() => {
        fetchAllSignals();
    }, []);

    // Fetch user signals, stakes, and stats when address changes
    useEffect(() => {
        if (address) {
            fetchUserSignals();
            fetchUserStakes();
            fetchUserStats();
        }
    }, [address]);

    const checkConnection = () => {
        if (isConnected()) {
            setConnected(true);
            const data = getLocalStorage();
            if (data?.addresses?.stx?.[0]?.address) {
                setAddress(data.addresses.stx[0].address);
            }
        }
    };

    const connectWallet = async () => {
        try {
            setIsLoading(true);
            setError(null);
            const response = await connect();
            if (response) {
                setConnected(true);
                const data = getLocalStorage();
                if (data?.addresses?.stx?.[0]?.address) {
                    setAddress(data.addresses.stx[0].address);
                }
            }
        } catch (err) {
            console.error('Error connecting wallet:', err);
            setError('Failed to connect wallet');
        } finally {
            setIsLoading(false);
        }
    };

    const disconnectWallet = useCallback(() => {
        disconnect();
        try {
            localStorage.removeItem('stacks-session');
            localStorage.removeItem('blockstack-session');
        } catch (e) {
            console.error('Error clearing localStorage:', e);
        }
        setConnected(false);
        setAddress(null);
        setBalance(null);
        setError(null);
        setUserSignals([]);
        setUserStakes(new Map());
        setUserStats(null);
    }, []);

    const fetchBalance = useCallback(async () => {
        if (!address) return;

        try {
            setIsLoading(true);
            const response = await fetch(`${API_BASE_URL}/extended/v1/address/${address}/stx`);
            const data = await response.json();
            const balanceInSTX = parseInt(data.balance || '0') / 1_000_000;
            setBalance(balanceInSTX);
            setError(null);
        } catch (err) {
            console.error('Error fetching balance:', err);
            setError('Failed to fetch balance');
        } finally {
            setIsLoading(false);
        }
    }, [address]);

    const formatAddress = (addr: string | null): string => {
        if (!addr) return '';
        return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
    };

    // ============ READ-ONLY CONTRACT FUNCTIONS ============

    const getSignal = useCallback(async (signalId: number): Promise<Signal | null> => {
        try {
            const result = await fetchCallReadOnlyFunction({
                contractAddress: CONTRACT_ADDRESS,
                contractName: CONTRACT_NAME,
                functionName: 'get-signal',
                functionArgs: [uintCV(signalId)],
                network: NETWORK,
                senderAddress: CONTRACT_ADDRESS,
            });

            const json = cvToJSON(result);

            if (!json || !json.value || !json.value.value) return null;

            const signalData = json.value.value;
            const parsed: Signal = {
                id: signalId,
                creator: signalData.creator?.value || '',
                content: signalData.content?.value || '',
                category: signalData.category?.value || '',
                createdBlock: parseInt(signalData.created?.value || '0'),
                closedAt: signalData['closed-at']?.value
                    ? parseInt(signalData['closed-at'].value.value || '0')
                    : null,
                minCloseBlock: parseInt(signalData['min-close-block']?.value || '0'),
                supportTotal: parseInt(signalData['support-total']?.value || '0') / 1_000_000,
                opposeTotal: parseInt(signalData['oppose-total']?.value || '0') / 1_000_000,
                supportCount: parseInt(signalData['support-count']?.value || '0'),
                opposeCount: parseInt(signalData['oppose-count']?.value || '0'),
                isClosed: signalData['is-closed']?.value === true,
                winningSide: signalData['winning-side']?.value
                    ? signalData['winning-side'].value.value as 'support' | 'oppose'
                    : null,
            };

            return parsed;
        } catch (err) {
            console.error('Error getting signal:', err);
            return null;
        }
    }, []);

    const getSignalCount = useCallback(async (): Promise<number> => {
        try {
            const result = await fetchCallReadOnlyFunction({
                contractAddress: CONTRACT_ADDRESS,
                contractName: CONTRACT_NAME,
                functionName: 'get-signal-count',
                functionArgs: [],
                network: NETWORK,
                senderAddress: CONTRACT_ADDRESS,
            });
            const json = cvToJSON(result);
            return parseInt(json.value) || 0;
        } catch (err) {
            console.error('Error getting signal count:', err);
            return 0;
        }
    }, []);

    const getStake = useCallback(async (signalId: number, staker?: string): Promise<Stake | null> => {
        const stakerAddress = staker || address;
        if (!stakerAddress) return null;

        try {
            const result = await fetchCallReadOnlyFunction({
                contractAddress: CONTRACT_ADDRESS,
                contractName: CONTRACT_NAME,
                functionName: 'get-stake',
                functionArgs: [uintCV(signalId), principalCV(stakerAddress)],
                network: NETWORK,
                senderAddress: CONTRACT_ADDRESS,
            });

            const json = cvToJSON(result);

            if (!json || !json.value || !json.value.value) return null;

            const stakeData = json.value.value;
            const parsed: Stake = {
                amount: parseInt(stakeData.amount?.value || '0') / 1_000_000,
                side: stakeData.side?.value as 'support' | 'oppose',
                stakedAt: parseInt(stakeData['staked-at']?.value || '0'),
                claimed: stakeData.claimed?.value === true,
            };

            return parsed;
        } catch (err) {
            console.error('Error getting stake:', err);
            return null;
        }
    }, [address]);

    const getUserStats = useCallback(async (user?: string): Promise<UserStats> => {
        const userAddress = user || address || CONTRACT_ADDRESS;

        try {
            const result = await fetchCallReadOnlyFunction({
                contractAddress: CONTRACT_ADDRESS,
                contractName: CONTRACT_NAME,
                functionName: 'get-user-stats',
                functionArgs: [principalCV(userAddress)],
                network: NETWORK,
                senderAddress: CONTRACT_ADDRESS,
            });

            const json = cvToJSON(result);

            if (!json || !json.value) {
                return {
                    signalsCreated: 0,
                    totalStaked: 0,
                    totalWon: 0,
                    totalLost: 0,
                    stakesPlaced: 0,
                    stakesWon: 0,
                };
            }

            const statsData = json.value;
            const parsed: UserStats = {
                signalsCreated: parseInt(statsData['signals-created']?.value || '0'),
                totalStaked: parseInt(statsData['total-staked']?.value || '0') / 1_000_000,
                totalWon: parseInt(statsData['total-won']?.value || '0') / 1_000_000,
                totalLost: parseInt(statsData['total-lost']?.value || '0') / 1_000_000,
                stakesPlaced: parseInt(statsData['stakes-placed']?.value || '0'),
                stakesWon: parseInt(statsData['stakes-won']?.value || '0'),
            };

            return parsed;
        } catch (err) {
            console.error('Error getting user stats:', err);
            return {
                signalsCreated: 0,
                totalStaked: 0,
                totalWon: 0,
                totalLost: 0,
                stakesPlaced: 0,
                stakesWon: 0,
            };
        }
    }, [address]);

    const getSignalSummary = useCallback(async (signalId: number): Promise<SignalSummary | null> => {
        try {
            const result = await fetchCallReadOnlyFunction({
                contractAddress: CONTRACT_ADDRESS,
                contractName: CONTRACT_NAME,
                functionName: 'get-signal-summary',
                functionArgs: [uintCV(signalId)],
                network: NETWORK,
                senderAddress: CONTRACT_ADDRESS,
            });

            const json = cvToJSON(result);

            if (!json || !json.value || !json.value.value) return null;

            const summaryData = json.value.value;
            const parsed: SignalSummary = {
                id: parseInt(summaryData['signal-id']?.value || '0'),
                creator: summaryData.creator?.value || '',
                content: summaryData.content?.value || '',
                category: summaryData.category?.value || '',
                createdBlock: parseInt(summaryData.created?.value || '0'),
                supportTotal: parseInt(summaryData['support-total']?.value || '0') / 1_000_000,
                opposeTotal: parseInt(summaryData['oppose-total']?.value || '0') / 1_000_000,
                totalStaked: parseInt(summaryData['total-staked']?.value || '0') / 1_000_000,
                supportPercentage: parseInt(summaryData['support-percentage']?.value || '0'),
                supportCount: parseInt(summaryData['support-count']?.value || '0'),
                opposeCount: parseInt(summaryData['oppose-count']?.value || '0'),
                isClosed: summaryData['is-closed']?.value === true,
                winningSide: summaryData['winning-side']?.value
                    ? summaryData['winning-side'].value.value
                    : null,
                canClose: summaryData['can-close']?.value === true,
            };

            return parsed;
        } catch (err) {
            console.error('Error getting signal summary:', err);
            return null;
        }
    }, []);

    const calculatePayout = useCallback(async (signalId: number, staker?: string): Promise<PayoutCalculation | null> => {
        const stakerAddress = staker || address;
        if (!stakerAddress) return null;

        try {
            const result = await fetchCallReadOnlyFunction({
                contractAddress: CONTRACT_ADDRESS,
                contractName: CONTRACT_NAME,
                functionName: 'calculate-payout',
                functionArgs: [uintCV(signalId), principalCV(stakerAddress)],
                network: NETWORK,
                senderAddress: CONTRACT_ADDRESS,
            });

            const json = cvToJSON(result);

            if (!json || !json.value || !json.value.value) return null;

            const payoutData = json.value.value;
            const parsed: PayoutCalculation = {
                isWinner: payoutData['is-winner']?.value === true,
                stakeAmount: parseInt(payoutData['stake-amount']?.value || '0') / 1_000_000,
                winnings: parseInt(payoutData.winnings?.value || '0') / 1_000_000,
                totalPayout: parseInt(payoutData['total-payout']?.value || '0') / 1_000_000,
                claimed: payoutData.claimed?.value === true,
            };

            return parsed;
        } catch (err) {
            console.error('Error calculating payout:', err);
            return null;
        }
    }, [address]);

    const fetchAllSignals = useCallback(async () => {
        try {
            setIsLoading(true);
            const count = await getSignalCount();
            const fetchedSignals: Signal[] = [];

            for (let i = 1; i <= count; i++) {
                const signal = await getSignal(i);
                if (signal) {
                    fetchedSignals.push(signal);
                }
            }

            setSignals(fetchedSignals);
        } catch (err) {
            console.error('Error fetching signals:', err);
            setError('Failed to fetch signals');
        } finally {
            setIsLoading(false);
        }
    }, [getSignalCount, getSignal]);

    const fetchUserSignals = useCallback(async () => {
        if (!address) return;

        try {
            const count = await getSignalCount();
            const fetchedSignals: Signal[] = [];

            console.log('Fetching user signals for address:', address);

            for (let i = 1; i <= count; i++) {
                const signal = await getSignal(i);
                if (signal && signal.creator === address) {
                    fetchedSignals.push(signal);
                }
            }

            console.log('User signals found:', fetchedSignals.length);
            setUserSignals(fetchedSignals);
        } catch (err) {
            console.error('Error fetching user signals:', err);
        }
    }, [getSignalCount, getSignal, address]);

    const fetchUserStakes = useCallback(async () => {
        if (!address) return;

        try {
            const count = await getSignalCount();
            const stakes = new Map<number, Stake>();

            for (let i = 1; i <= count; i++) {
                const stake = await getStake(i);
                if (stake && stake.amount > 0) {
                    stakes.set(i, stake);
                }
            }

            setUserStakes(stakes);
        } catch (err) {
            console.error('Error fetching user stakes:', err);
        }
    }, [getSignalCount, getStake, address]);

    const fetchUserStats = useCallback(async () => {
        if (!address) return;

        try {
            const stats = await getUserStats();
            setUserStats(stats);
        } catch (err) {
            console.error('Error fetching user stats:', err);
        }
    }, [getUserStats, address]);

    // ============ WRITE CONTRACT FUNCTIONS ============

    const createSignal = useCallback(async (
        content: string,
        category: string
    ): Promise<void> => {
        if (!address) {
            throw new Error('Wallet not connected');
        }

        const safeContent = content.slice(0, 500);
        const safeCategory = category.slice(0, 50);

        console.log('Creating signal with:', {
            contractAddress: CONTRACT_ADDRESS,
            contractName: CONTRACT_NAME,
            content: safeContent,
            category: safeCategory,
            network: NETWORK_NAME
        });

        return new Promise((resolve, reject) => {
            openContractCall({
                contractAddress: CONTRACT_ADDRESS,
                contractName: CONTRACT_NAME,
                functionName: 'create-signal',
                functionArgs: [
                    stringUtf8CV(safeContent),
                    stringAsciiCV(safeCategory)
                ],
                network: NETWORK,
                postConditionMode: PostConditionMode.Allow,
                postConditions: [],
                onFinish: async (data) => {
                    console.log('Signal creation finished:', data);
                    setTimeout(() => {
                        fetchAllSignals();
                        fetchUserSignals();
                        fetchUserStats();
                    }, 5000);
                    resolve();
                },
                onCancel: () => {
                    console.log('Signal creation cancelled');
                    reject(new Error('Transaction cancelled by user'));
                },
            });
        });
    }, [address, fetchAllSignals, fetchUserSignals, fetchUserStats]);

    const stake = useCallback(async (
        signalId: number,
        amount: number,
        side: 'support' | 'oppose'
    ): Promise<void> => {
        if (!address) {
            throw new Error('Wallet not connected');
        }

        const amountInMicroSTX = Math.floor(amount * 1_000_000);

        const postConditions = [
            Pc.principal(address).willSendEq(amountInMicroSTX).ustx()
        ];

        console.log('Staking on signal:', {
            signalId,
            amount: amountInMicroSTX,
            side
        });

        return new Promise((resolve, reject) => {
            openContractCall({
                contractAddress: CONTRACT_ADDRESS,
                contractName: CONTRACT_NAME,
                functionName: 'stake',
                functionArgs: [
                    uintCV(signalId),
                    uintCV(amountInMicroSTX),
                    stringAsciiCV(side)
                ],
                network: NETWORK,
                postConditionMode: PostConditionMode.Deny,
                postConditions,
                onFinish: async (data) => {
                    console.log('Stake finished:', data);
                    setTimeout(() => {
                        fetchAllSignals();
                        fetchUserStakes();
                        fetchUserStats();
                        fetchBalance();
                    }, 5000);
                    resolve();
                },
                onCancel: () => {
                    console.log('Stake cancelled');
                    reject(new Error('Transaction cancelled by user'));
                },
            });
        });
    }, [address, fetchAllSignals, fetchUserStakes, fetchUserStats, fetchBalance]);

    const closeSignal = useCallback(async (signalId: number): Promise<void> => {
        if (!address) {
            throw new Error('Wallet not connected');
        }

        console.log('Closing signal:', signalId);

        return new Promise((resolve, reject) => {
            openContractCall({
                contractAddress: CONTRACT_ADDRESS,
                contractName: CONTRACT_NAME,
                functionName: 'close-signal',
                functionArgs: [uintCV(signalId)],
                network: NETWORK,
                postConditionMode: PostConditionMode.Allow,
                postConditions: [],
                onFinish: async (data) => {
                    console.log('Signal closure finished:', data);
                    setTimeout(() => {
                        fetchAllSignals();
                        fetchUserSignals();
                    }, 5000);
                    resolve();
                },
                onCancel: () => {
                    console.log('Signal closure cancelled');
                    reject(new Error('Transaction cancelled by user'));
                },
            });
        });
    }, [address, fetchAllSignals, fetchUserSignals]);

    const claimPayout = useCallback(async (signalId: number): Promise<void> => {
        if (!address) {
            throw new Error('Wallet not connected');
        }

        console.log('Claiming payout for signal:', signalId);

        return new Promise((resolve, reject) => {
            openContractCall({
                contractAddress: CONTRACT_ADDRESS,
                contractName: CONTRACT_NAME,
                functionName: 'claim-payout',
                functionArgs: [uintCV(signalId)],
                network: NETWORK,
                postConditionMode: PostConditionMode.Allow,
                postConditions: [],
                onFinish: async (data) => {
                    console.log('Payout claim finished:', data);
                    setTimeout(() => {
                        fetchAllSignals();
                        fetchUserStakes();
                        fetchUserStats();
                        fetchBalance();
                    }, 5000);
                    resolve();
                },
                onCancel: () => {
                    console.log('Payout claim cancelled');
                    reject(new Error('Transaction cancelled by user'));
                },
            });
        });
    }, [address, fetchAllSignals, fetchUserStakes, fetchUserStats, fetchBalance]);

    const withdrawStake = useCallback(async (signalId: number): Promise<void> => {
        if (!address) {
            throw new Error('Wallet not connected');
        }

        console.log('Withdrawing stake from signal:', signalId);

        return new Promise((resolve, reject) => {
            openContractCall({
                contractAddress: CONTRACT_ADDRESS,
                contractName: CONTRACT_NAME,
                functionName: 'withdraw-stake',
                functionArgs: [uintCV(signalId)],
                network: NETWORK,
                postConditionMode: PostConditionMode.Allow,
                postConditions: [],
                onFinish: async (data) => {
                    console.log('Stake withdrawal finished:', data);
                    setTimeout(() => {
                        fetchAllSignals();
                        fetchUserStakes();
                        fetchUserStats();
                        fetchBalance();
                    }, 5000);
                    resolve();
                },
                onCancel: () => {
                    console.log('Stake withdrawal cancelled');
                    reject(new Error('Transaction cancelled by user'));
                },
            });
        });
    }, [address, fetchAllSignals, fetchUserStakes, fetchUserStats, fetchBalance]);

    const value: SignalBoardContextType = {
        connected,
        address,
        balance,
        isLoading,
        error,
        signals,
        userSignals,
        userStakes,
        userStats,
        network: NETWORK,
        networkName: NETWORK_NAME,
        connectWallet,
        disconnectWallet,
        fetchBalance,
        formatAddress,
        getSignal,
        getSignalCount,
        getStake,
        getUserStats,
        getSignalSummary,
        calculatePayout,
        fetchAllSignals,
        fetchUserSignals,
        fetchUserStakes,
        fetchUserStats,
        createSignal,
        stake,
        closeSignal,
        claimPayout,
        withdrawStake,
        MIN_STAKE,
        PLATFORM_FEE,
        FEE_DENOMINATOR,
        MIN_DURATION_BLOCKS,
    };

    return (
        <SignalBoardContext.Provider value={value}>
            {children}
        </SignalBoardContext.Provider>
    );
};

export default SignalBoardContext;