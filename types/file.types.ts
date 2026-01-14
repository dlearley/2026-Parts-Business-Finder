import { UserRole } from './auth/auth.types';

export type FileStatus = 'pending' | 'processing' | 'completed' | 'quarantined' | 'infected' | 'deleted';
export type FileAccessLevel = 'private' | 'shared' | 'public';
export type FileScanStatus = 'pending' | 'clean' | 'quarantined' | 'infected';
export type FilePermissionLevel = 'read' | 'write' | 'manage';

export interface FileMetadata {
  id: string;
  userId: string;
  orgId?: string;
  storageKey: string;
  originalFilename: string;
  sanitizedFilename: string;
  fileHash: string;
  mimeType: string;
  fileSize: number;
  fileType: string;
  status: FileStatus;
  accessLevel: FileAccessLevel;
  scanStatus: FileScanStatus;
  scanTimestamp?: Date;
  scanDetails?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
  expiryDate?: Date;
  metadata?: Record<string, any>;
}

export interface FileAccessPermission {
  id: string;
  fileId: string;
  userId?: string;
  orgId?: string;
  permissionLevel: FilePermissionLevel;
  sharedBy: string;
  sharedAt: Date;
  expiresAt?: Date;
  accessToken?: string;
}

export interface FileActivityLog {
  id: string;
  fileId: string;
  userId?: string;
  userEmail?: string;
  userRole?: UserRole;
  action: 'upload' | 'download' | 'delete' | 'share' | 'scan' | 'quarantine' | 'restore';
  ipAddress?: string;
  userAgent?: string;
  timestamp: Date;
  status: 'success' | 'failure';
  errorMessage?: string;
  metadata?: Record<string, any>;
}

export interface FileUploadRequest {
  file: File;
  folder?: string;
  accessLevel?: FileAccessLevel;
  expiryDate?: Date;
  metadata?: Record<string, any>;
}

export interface FileDownloadRequest {
  fileId: string;
  accessToken?: string;
}

export interface FileShareRequest {
  fileId: string;
  userId?: string;
  orgId?: string;
  permissionLevel: FilePermissionLevel;
  expiresAt?: Date;
  accessToken?: string;
}

export interface FileQuarantineRequest {
  fileId: string;
  reason: string;
  detectedThreats?: string[];
  adminNotes?: string;
}

export interface FileQuarantineReviewRequest {
  fileId: string;
  action: 'approve' | 'reject';
  adminNotes?: string;
}

export interface StorageQuota {
  userId: string;
  orgId?: string;
  usedStorage: number;
  totalStorage: number;
  fileCount: number;
  maxFiles: number;
}

export interface SignedUrlResponse {
  url: string;
  expiresAt: Date;
  fileId: string;
  filename: string;
  fileSize: number;
  mimeType: string;
}

export interface FileUploadResponse {
  success: boolean;
  message: string;
  fileId?: string;
  uploadToken?: string;
  expiresAt?: Date;
  signedUrl?: string;
  errors?: string[];
}

export interface FileDownloadResponse {
  success: boolean;
  message: string;
  fileId?: string;
  signedUrl?: string;
  expiresAt?: Date;
  filename?: string;
  fileSize?: number;
  mimeType?: string;
  errors?: string[];
}

export interface FileListResponse {
  success: boolean;
  message: string;
  files: FileMetadata[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface QuarantineFileInfo {
  fileId: string;
  originalFilename: string;
  userId: string;
  userEmail: string;
  quarantineDate: Date;
  reason: string;
  detectedThreats: string[];
  fileSize: number;
  mimeType: string;
}

export interface QuarantineListResponse {
  success: boolean;
  message: string;
  files: QuarantineFileInfo[];
  totalCount: number;
}

export interface StorageConfig {
  provider: 's3' | 'minio' | 'local';
  endpoint: string;
  region: string;
  accessKey: string;
  secretKey: string;
  bucketName: string;
  useSSL: boolean;
  maxFileSize: number;
  allowedMimeTypes: string[];
}

export interface FileValidationResult {
  valid: boolean;
  errors: string[];
  fileInfo?: {
    originalFilename: string;
    sanitizedFilename: string;
    mimeType: string;
    fileSize: number;
    fileHash: string;
  };
}