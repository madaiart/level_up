import type { DocumentDto, UserDto } from './index';

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type IsNever<T> = [T] extends [never] ? true : false;

describe('UserDto', () => {
  it('exposes id, name, email, nickname and createdAt as strings', () => {
    const user: UserDto = {
      id: '7d9f0c1e-2b3a-4c5d-8e9f-0a1b2c3d4e5f',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      nickname: 'ada',
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    const fieldTypes: [
      Equal<UserDto['id'], string>,
      Equal<UserDto['name'], string>,
      Equal<UserDto['email'], string>,
      Equal<UserDto['nickname'], string>,
      Equal<UserDto['createdAt'], string>,
    ] = [true, true, true, true, true];
    expect(fieldTypes).toEqual([true, true, true, true, true]);
    expect(user.email).toBe('ada@example.com');
  });

  it('has exactly the keys id, name, email, nickname and createdAt', () => {
    const exactKeys: Equal<keyof UserDto, 'id' | 'name' | 'email' | 'nickname' | 'createdAt'> =
      true;
    expect(exactKeys).toBe(true);
  });

  it('never exposes the password hash or the password', () => {
    const noSecrets: IsNever<
      Extract<keyof UserDto, 'password_hash' | 'passwordHash' | 'password'>
    > = true;
    expect(noSecrets).toBe(true);
  });

  it('uses camelCase keys (no created_at)', () => {
    const noSnakeCase: IsNever<Extract<keyof UserDto, 'created_at'>> = true;
    expect(noSnakeCase).toBe(true);
  });
});

describe('DocumentDto', () => {
  it('exposes id, originalName, mimeType, sizeBytes and createdAt', () => {
    const doc: DocumentDto = {
      id: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
      originalName: 'report.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2048,
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    const fieldTypes: [
      Equal<DocumentDto['id'], string>,
      Equal<DocumentDto['originalName'], string>,
      Equal<DocumentDto['mimeType'], string>,
      Equal<DocumentDto['sizeBytes'], number>,
      Equal<DocumentDto['createdAt'], string>,
    ] = [true, true, true, true, true];
    expect(fieldTypes).toEqual([true, true, true, true, true]);
    expect(doc.originalName).toBe('report.pdf');
  });

  it('has exactly the keys id, originalName, mimeType, sizeBytes and createdAt', () => {
    const exactKeys: Equal<
      keyof DocumentDto,
      'id' | 'originalName' | 'mimeType' | 'sizeBytes' | 'createdAt'
    > = true;
    expect(exactKeys).toBe(true);
  });

  it('never exposes reference (the path on disk), ownerId or shared', () => {
    const noInternals: IsNever<
      Extract<keyof DocumentDto, 'reference' | 'ownerId' | 'owner_id' | 'shared'>
    > = true;
    expect(noInternals).toBe(true);
  });

  it('uses camelCase keys (no original_name, mime_type, size_bytes or created_at)', () => {
    const noSnakeCase: IsNever<
      Extract<keyof DocumentDto, 'original_name' | 'mime_type' | 'size_bytes' | 'created_at'>
    > = true;
    expect(noSnakeCase).toBe(true);
  });
});
