import { APP_NAME } from './index';

describe('@knowledge-hub/utils', () => {
  it('exports the app name', () => {
    expect(APP_NAME).toBe('knowledge-hub');
  });
});
