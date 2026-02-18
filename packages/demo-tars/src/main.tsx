import { StrictMode } from 'react';
import * as ReactDOM from 'react-dom/client';
import { TarsProvider } from './pipeline/tars-provider';
import App from './app/app';

const root = ReactDOM.createRoot(
  document.getElementById('root') as HTMLElement,
);

root.render(
  <StrictMode>
    <TarsProvider>
      <App />
    </TarsProvider>
  </StrictMode>,
);
