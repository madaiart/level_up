export const APP_NAME = 'knowledge-hub';

export type { DocumentDto, UserDto } from './dto';
export {
  ALLOWED_EXTENSIONS,
  MAX_UPLOAD_BYTES,
  checkUpload,
  isAllowedFileSize,
  isAllowedFileType,
} from './upload-limits';
export type { AllowedExtension, UploadCandidate, UploadCheck } from './upload-limits';
