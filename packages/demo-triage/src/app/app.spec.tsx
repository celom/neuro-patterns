import { render } from '@testing-library/react';
import App from './app';

describe('App', () => {
  it('should render without crashing', () => {
    const { baseElement } = render(<App />);
    expect(baseElement).toBeTruthy();
  });

  it('should show the pipeline header', () => {
    const { getByText } = render(<App />);
    expect(getByText('Neuro Triage Pipeline')).toBeTruthy();
  });

  it('should show play button initially', () => {
    const { getByText } = render(<App />);
    expect(getByText('Play')).toBeTruthy();
  });
});
