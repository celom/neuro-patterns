import { useParams, Navigate } from 'react-router-dom';
import { patterns } from '../patterns';
import { PatternPage } from '../components/pattern-page';

export function PatternRoute() {
  const { patternId } = useParams<{ patternId: string }>();
  const pattern = patterns.find((p) => p.id === patternId);

  if (!pattern) {
    return <Navigate to="/" replace />;
  }

  // Pattern-specific content will be plugged in here as we implement each one
  return <PatternPage pattern={pattern} />;
}
