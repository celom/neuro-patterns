import { PipelineProvider } from '../pipeline/pipeline-provider';
import { Header } from '../components/header';
import { SystemMonitoring, PipelineView } from '../components/pipeline-view';
import { ModelImpactPanel } from '../components/model-impact-panel';
import { StatsBar } from '../components/stats-bar';

export function App() {
  return (
    <PipelineProvider>
      <div className="h-screen flex flex-col bg-bg-primary text-text-primary">
        <Header />
        <SystemMonitoring />
        <ModelImpactPanel />
        <PipelineView />
        <StatsBar />
      </div>
    </PipelineProvider>
  );
}

export default App;
