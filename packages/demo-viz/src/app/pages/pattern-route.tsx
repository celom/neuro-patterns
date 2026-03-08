import { Navigate, useParams } from 'react-router-dom';
import type { ReactNode } from 'react';
import { PatternPage } from '../components/pattern-page';
import { patterns } from '../patterns';
import { PredictiveLoopDocumentation } from '../patterns/predictive-loop';

const documentation: Record<string, ReactNode> = {
  'predictive-loop': <PredictiveLoopDocumentation />,
};

export function PatternRoute() {
  const { patternId } = useParams<{ patternId: string }>();
  const pattern = patterns.find((p) => p.id === patternId);

  if (!pattern) {
    return <Navigate to="/" replace />;
  }

  return (
    <PatternPage pattern={pattern} documentation={documentation[pattern.id]} />
  );
}
