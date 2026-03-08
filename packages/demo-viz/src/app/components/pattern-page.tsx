import { useState, type ReactNode } from 'react';
import type { PatternEntry } from '../patterns';

type Tab = 'documentation' | 'visual' | 'code' | 'use-cases';

const tabs: { key: Tab; label: string }[] = [
  { key: 'documentation', label: 'Documentation' },
  { key: 'visual', label: 'Visualization' },
  { key: 'code', label: 'Code Demo' },
  { key: 'use-cases', label: 'Use Cases' },
];

interface PatternPageProps {
  pattern: PatternEntry;
  documentation?: ReactNode;
  visual?: ReactNode;
  codeDemo?: ReactNode;
  useCases?: ReactNode;
}

export function PatternPage({
  pattern,
  documentation,
  visual,
  codeDemo,
  useCases,
}: PatternPageProps) {
  const [activeTab, setActiveTab] = useState<Tab>('documentation');

  const content: Record<Tab, ReactNode | undefined> = {
    documentation,
    visual,
    code: codeDemo,
    'use-cases': useCases,
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      {/* Header */}
      <header className="shrink-0 border-b border-border-subtle px-6 py-4">
        <div className="flex items-center gap-3">
          <span className="text-sm font-mono text-text-muted">
            #{pattern.number}
          </span>
          <h2 className="text-xl font-semibold text-text-primary">
            {pattern.name}
          </h2>
        </div>
        <p className="text-sm text-text-secondary mt-1">
          {pattern.description}
        </p>
      </header>

      {/* Tabs */}
      <div className="shrink-0 border-b border-border-subtle px-6">
        <div className="flex gap-0">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.key
                  ? 'border-neural-500 text-neural-300'
                  : 'border-transparent text-text-muted hover:text-text-secondary'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {content[activeTab] ?? (
          <Placeholder tab={activeTab} pattern={pattern} />
        )}
      </div>
    </div>
  );
}

function Placeholder({ tab, pattern }: { tab: Tab; pattern: PatternEntry }) {
  return (
    <div className="flex items-center justify-center h-full">
      <div className="text-center">
        <p className="text-text-muted text-sm">
          {tab === 'documentation' && `Documentation for ${pattern.name}`}
          {tab === 'visual' && `Visualization for ${pattern.name}`}
          {tab === 'code' && `Code demo for ${pattern.name}`}
          {tab === 'use-cases' && `Use cases for ${pattern.name}`}
        </p>
        <p className="text-text-muted/50 text-xs mt-1">Coming soon</p>
      </div>
    </div>
  );
}
