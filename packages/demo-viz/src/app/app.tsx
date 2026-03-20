import { Route, Routes } from 'react-router-dom';
import { Sidebar } from './components/sidebar';
import { Home } from './components/home';
import { PatternRoute } from './pages/pattern-route';
import { CognitiveLoopPage } from './pages/cognitive-loop-page';
import { AblationPage } from './pages/ablation-page';
import { MarketPulsePage } from './pages/market-pulse-page';

export function App() {
  return (
    <div className="flex min-h-screen bg-surface">
      <Sidebar />
      <main className="flex-1 min-w-0">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/pattern/:patternId" element={<PatternRoute />} />
          <Route path="/cognitive-loop" element={<CognitiveLoopPage />} />
          <Route path="/ablation" element={<AblationPage />} />
          <Route path="/market-pulse" element={<MarketPulsePage />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;
