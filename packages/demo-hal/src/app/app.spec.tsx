import { render } from '@testing-library/react';

import App from './app';

describe('App', () => {
  it('should render successfully', () => {
    const { baseElement } = render(<App />);
    expect(baseElement).toBeTruthy();
  });

  it('should display HAL 9000 title', () => {
    const { getByText } = render(<App />);
    expect(getByText('HAL 9000')).toBeTruthy();
  });
});
