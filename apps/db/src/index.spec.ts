import { DB_APPLICATION_NAME } from './index';

describe('@knowledge-hub/db', () => {
  it('derives the connection application name from utils', () => {
    expect(DB_APPLICATION_NAME).toBe('knowledge-hub-db');
  });
});
