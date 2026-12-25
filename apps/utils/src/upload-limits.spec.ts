import {
  ALLOWED_EXTENSIONS,
  MAX_UPLOAD_BYTES,
  checkUpload,
  isAllowedFileSize,
  isAllowedFileType,
} from './index';

describe('upload limits', () => {
  it('sets the maximum upload size to 10 MB (10485760 bytes)', () => {
    expect(MAX_UPLOAD_BYTES).toBe(10 * 1024 * 1024);
    expect(MAX_UPLOAD_BYTES).toBe(10485760);
  });

  it('allows exactly the .pdf, .txt and .md file types', () => {
    expect([...ALLOWED_EXTENSIONS].sort()).toEqual(['.md', '.pdf', '.txt']);
  });
});

describe('isAllowedFileType', () => {
  it.each(['report.pdf', 'notes.txt', 'README.md', 'my.notes.v2.md'])('accepts %s', (name) => {
    expect(isAllowedFileType(name)).toBe(true);
  });

  it.each(['REPORT.PDF', 'NOTES.TXT', 'README.MD', 'Report.Pdf', 'notes.TxT', 'readme.mD'])(
    'matches the extension case-insensitively: accepts %s',
    (name) => {
      expect(isAllowedFileType(name)).toBe(true);
    },
  );

  it.each(['report.pdf.exe', 'REPORT.PDF.EXE', 'notes.txt.png', 'readme.md.zip'])(
    'checks only the last extension: rejects %s',
    (name) => {
      expect(isAllowedFileType(name)).toBe(false);
    },
  );

  it.each(['image.png', 'archive.zip', 'script.exe', 'document.docx', 'no-extension', 'pdf', ''])(
    'rejects %j',
    (name) => {
      expect(isAllowedFileType(name)).toBe(false);
    },
  );
});

describe('isAllowedFileSize', () => {
  it('accepts a file of 1 byte', () => {
    expect(isAllowedFileSize(1)).toBe(true);
  });

  it('accepts a file of exactly 10 MB', () => {
    expect(isAllowedFileSize(10485760)).toBe(true);
  });

  it('rejects a file over 10 MB', () => {
    expect(isAllowedFileSize(10485761)).toBe(false);
  });

  it('rejects an empty file', () => {
    expect(isAllowedFileSize(0)).toBe(false);
  });

  it('rejects a negative size', () => {
    expect(isAllowedFileSize(-1)).toBe(false);
  });
});

describe('checkUpload', () => {
  it.each([
    { name: 'report.pdf', sizeBytes: 1024 },
    { name: 'notes.txt', sizeBytes: 1 },
    { name: 'README.md', sizeBytes: 10485760 },
    { name: 'REPORT.PDF', sizeBytes: 2048 },
    { name: 'Notes.TxT', sizeBytes: 2048 },
  ])('accepts $name of $sizeBytes bytes', (file) => {
    expect(checkUpload(file)).toEqual({ ok: true });
  });

  it('rejects a file of a type other than .pdf, .txt or .md with 400', () => {
    expect(checkUpload({ name: 'image.png', sizeBytes: 1024 })).toEqual({ ok: false, status: 400 });
  });

  it('rejects report.pdf.exe with 400 because only the last extension counts', () => {
    expect(checkUpload({ name: 'report.pdf.exe', sizeBytes: 1024 })).toEqual({
      ok: false,
      status: 400,
    });
  });

  it('rejects an empty file with 400', () => {
    expect(checkUpload({ name: 'notes.txt', sizeBytes: 0 })).toEqual({ ok: false, status: 400 });
  });

  it('rejects a file over 10 MB with 413', () => {
    expect(checkUpload({ name: 'report.pdf', sizeBytes: 10485761 })).toEqual({
      ok: false,
      status: 413,
    });
  });

  it('checks the type before the size: a wrong-type file that is also over 10 MB is rejected with 400', () => {
    expect(checkUpload({ name: 'image.png', sizeBytes: 10485761 })).toEqual({
      ok: false,
      status: 400,
    });
  });

  it('checks the type before emptiness: an empty wrong-type file is rejected with 400', () => {
    expect(checkUpload({ name: 'image.png', sizeBytes: 0 })).toEqual({ ok: false, status: 400 });
  });
});
