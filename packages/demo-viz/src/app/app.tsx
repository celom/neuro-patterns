import { Route, Routes } from 'react-router-dom';
import { Sidebar } from './components/sidebar';
import { Home } from './components/home';
import { PatternRoute } from './pages/pattern-route';

export function App() {
  return (
    <div className="flex min-h-screen bg-surface">
      <Sidebar />
      <main className="flex-1 min-w-0">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/pattern/:patternId" element={<PatternRoute />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;
