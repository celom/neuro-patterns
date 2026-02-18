import { Header } from '../components/header';
import { ChatPanel } from '../components/chat-panel';
import { CognitiveDashboard } from '../components/cognitive-dashboard';
import { StatusBar } from '../components/status-bar';

export function App() {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        width: '100vw',
      }}
    >
      <Header />

      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        <ChatPanel />
        <CognitiveDashboard />
      </div>

      <StatusBar />
    </div>
  );
}

export default App;
