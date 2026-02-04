
import React from 'react';

export const MIN_STAKE = 0.1;
export const BLOCKS_PER_DAY = 144; // Approximation for Stacks

export const CATEGORIES = [
  'Macro',
  'Tech',
  'Politics',
  'Crypto',
  'Sports',
  'Social',
  'Science'
];

export const formatSTX = (val: number) => `${val.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 })} STX`;

export const getPercentage = (val: number, total: number) => {
  if (total === 0) return 50;
  return (val / total) * 100;
};
