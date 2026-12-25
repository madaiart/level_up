export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const ALLOWED_EXTENSIONS = ['.pdf', '.txt', '.md'] as const;

export type AllowedExtension = (typeof ALLOWED_EXTENSIONS)[number];

export interface UploadCandidate {
  name: string;
  sizeBytes: number;
}

export type UploadCheck = { ok: true } | { ok: false; status: 400 | 413 };

const allowed: ReadonlySet<string> = new Set(ALLOWED_EXTENSIONS);

export function isAllowedFileType(fileName: string): boolean {
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot === -1) {
    return false;
  }
  return allowed.has(fileName.slice(lastDot).toLowerCase());
}

export function isAllowedFileSize(sizeBytes: number): boolean {
  return sizeBytes > 0 && sizeBytes <= MAX_UPLOAD_BYTES;
}

export function checkUpload(file: UploadCandidate): UploadCheck {
  if (!isAllowedFileType(file.name)) {
    return { ok: false, status: 400 };
  }
  if (!(file.sizeBytes > 0)) {
    return { ok: false, status: 400 };
  }
  if (!isAllowedFileSize(file.sizeBytes)) {
    return { ok: false, status: 413 };
  }
  return { ok: true };
}
