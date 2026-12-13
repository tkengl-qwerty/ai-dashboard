import React from 'react';
import { DataProvenanceEntry } from '../types/market';

interface SourceStampProps {
  source?: string;
  asOf?: string;
  entry?: DataProvenanceEntry;
  prefix?: string;
  className?: string;
}

export const SourceStamp: React.FC<SourceStampProps> = ({
  source,
  asOf,
  entry,
  prefix = 'Source',
  className = '',
}) => {
  const resolvedSource = entry?.source || source;
  const resolvedAsOf = entry?.asOf || asOf;

  if (!resolvedSource && !resolvedAsOf) return null;

  return (
    <div
      className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] leading-tight text-slate-500 tabular-nums ${className}`}
    >
      {resolvedSource && (
        <span>
          <span className="text-slate-600 uppercase tracking-wider">{prefix}:</span>{' '}
          <span className="text-slate-400">{resolvedSource}</span>
        </span>
      )}
      {resolvedSource && resolvedAsOf && <span className="text-slate-700">·</span>}
      {resolvedAsOf && (
        <span>
          <span className="text-slate-600 uppercase tracking-wider">As of:</span>{' '}
          <span className="text-slate-300">{resolvedAsOf}</span>
        </span>
      )}
    </div>
  );
};
