import { useParams, Navigate } from 'react-router-dom';
import { patterns } from '../patterns';
import { PatternPage } from '../components/pattern-page';
import {
  PredictiveLoopVisualization,
  PredictiveLoopCodeDemo,
  PredictiveLoopUseCases,
} from '../patterns/predictive-loop';

export function PatternRoute() {
  const { patternId } = useParams<{ patternId: string }>();
  const pattern = patterns.find((p) => p.id === patternId);

  if (!pattern) {
    return <Navigate to="/" replace />;
  }

  // Pattern-specific content
  if (pattern.id === 'predictive-loop') {
    return (
      <PatternPage
        pattern={pattern}
        visual={<PredictiveLoopVisualization />}
        codeDemo={<PredictiveLoopCodeDemo />}
        useCases={<PredictiveLoopUseCases />}
      />
    );
  }

  return <PatternPage pattern={pattern} />;
}
