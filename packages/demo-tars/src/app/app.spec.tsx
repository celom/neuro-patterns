import { render } from '@testing-library/react';
import App from './app';
import { TarsProvider } from '../pipeline/tars-provider';

describe('App', () => {
  it('should render successfully', () => {
    const { baseElement } = render(
      <TarsProvider>
        <App />
      </TarsProvider>
    );
    expect(baseElement).toBeTruthy();
  });

  it('should show TARS header', () => {
    const { getAllByText } = render(
      <TarsProvider>
        <App />
      </TarsProvider>
    );
    expect(getAllByText(/TARS/i).length).toBeGreaterThan(0);
  });
});
