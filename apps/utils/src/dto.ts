export interface UserDto {
  id: string;
  name: string;
  email: string;
  nickname: string;
  createdAt: string;
}

export interface DocumentDto {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}
