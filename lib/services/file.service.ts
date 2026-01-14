import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';
import path from 'path';
import { FileMetadata, FileAccessPermission, FileActivityLog, FileStatus, FileScanStatus, FileAccessLevel, FilePermissionLevel, FileValidationResult, StorageQuota, QuarantineFileInfo } from '@/types/file.types';
import { AuditService } from './audit.service';
import { AuditEventType } from '@/types/auth/permissions.types';
import { UserService } from './user.service';

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB default
const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'image/jpeg',
  'image/png',
  'image/gif',
];

const FREE_STORAGE_QUOTA = 5 * 1024 * 1024 * 1024; // 5GB
const PREMIUM_STORAGE_QUOTA = 100 * 1024 * 1024 * 1024; // 100GB

// Simulated storage for development
const fileStorage: Map<string, FileMetadata> = new Map();
const fileAccessStorage: Map<string, FileAccessPermission> = new Map();
const fileActivityStorage: Map<string, FileActivityLog> = new Map();
const quarantineStorage: Map<string, QuarantineFileInfo> = new Map();

// Simulated S3/MinIO client interface
interface StorageClient {
  uploadFile(key: string, fileData: Buffer, metadata: Record<string, any>): Promise<string>;
  downloadFile(key: string): Promise<Buffer>;
  deleteFile(key: string): Promise<void>;
  generateSignedUrl(key: string, expiresIn: number): Promise<string>;
  fileExists(key: string): Promise<boolean>;
}

class MockStorageClient implements StorageClient {
  private storage: Map<string, Buffer> = new Map();
  private metadata: Map<string, Record<string, any>> = new Map();

  async uploadFile(key: string, fileData: Buffer, metadata: Record<string, any>): Promise<string> {
    this.storage.set(key, fileData);
    this.metadata.set(key, metadata);
    return key;
  }

  async downloadFile(key: string): Promise<Buffer> {
    const fileData = this.storage.get(key);
    if (!fileData) {
      throw new Error('File not found');
    }
    return fileData;
  }

  async deleteFile(key: string): Promise<void> {
    this.storage.delete(key);
    this.metadata.delete(key);
  }

  async generateSignedUrl(key: string, expiresIn: number): Promise<string> {
    return `https://mock-storage.example.com/${key}?expires=${Date.now() + expiresIn * 1000}`;
  }

  async fileExists(key: string): Promise<boolean> {
    return this.storage.has(key);
  }
}

const storageClient = new MockStorageClient();

export class FileService {
  static async validateFile(file: File): Promise<FileValidationResult> {
    const errors: string[] = [];
    const fileInfo: FileValidationResult['fileInfo'] = {
      originalFilename: file.name,
      sanitizedFilename: this.sanitizeFilename(file.name),
      mimeType: file.type,
      fileSize: file.size,
      fileHash: '',
    };

    // Check file size
    if (file.size > MAX_FILE_SIZE) {
      errors.push(`File size exceeds maximum limit of ${MAX_FILE_SIZE / 1024 / 1024}MB`);
    }

    // Check MIME type
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      errors.push(`File type ${file.type} is not allowed`);
    }

    // Check file extension
    const fileExtension = path.extname(file.name).toLowerCase();
    const allowedExtensions = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.csv', '.jpg', '.jpeg', '.png', '.gif'];
    if (!allowedExtensions.includes(fileExtension)) {
      errors.push(`File extension ${fileExtension} is not allowed`);
    }

    // Check for suspicious patterns in filename
    if (this.hasSuspiciousFilename(file.name)) {
      errors.push('Filename contains suspicious patterns');
    }

    // Calculate file hash (simplified for mock)
    const fileHash = crypto.createHash('sha256').update(file.name + file.size + file.type).digest('hex');
    fileInfo.fileHash = fileHash;

    return {
      valid: errors.length === 0,
      errors,
      fileInfo,
    };
  }

  private static sanitizeFilename(filename: string): string {
    // Remove potentially dangerous characters
    return filename
      .replace(/[^a-zA-Z0-9\.\-\_ ]/g, '_')
      .replace(/\s+/g, '_')
      .substring(0, 100);
  }

  private static hasSuspiciousFilename(filename: string): boolean {
    const suspiciousPatterns = [
      '../',
      '..\\',
      '<script>',
      '</script>',
      '<?',
      '?>',
      '1=1',
      'OR 1=1',
      'UNION SELECT',
      'DROP TABLE',
      'EXEC(',
      'xp_cmdshell',
    ];

    const lowerFilename = filename.toLowerCase();
    return suspiciousPatterns.some((pattern) => lowerFilename.includes(pattern.toLowerCase()));
  }

  static async uploadFile(
    userId: string,
    file: File,
    folder: string = 'uploads',
    accessLevel: FileAccessLevel = 'private',
    expiryDate?: Date,
    metadata?: Record<string, any>
  ): Promise<FileMetadata> {
    // Validate file first
    const validationResult = await this.validateFile(file);
    if (!validationResult.valid) {
      throw new Error(`File validation failed: ${validationResult.errors.join(', ')}`);
    }

    const user = UserService.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Check storage quota
    const quota = await this.getUserStorageQuota(userId);
    if (quota.usedStorage + file.size > quota.totalStorage) {
      throw new Error('Storage quota exceeded');
    }

    // Generate unique storage key
    const fileId = uuidv4();
    const storageKey = `${folder}/${userId}/${fileId}${path.extname(file.name)}`;

    // Create file metadata
    const fileMetadata: FileMetadata = {
      id: fileId,
      userId,
      orgId: metadata?.orgId,
      storageKey,
      originalFilename: file.name,
      sanitizedFilename: validationResult.fileInfo!.sanitizedFilename,
      fileHash: validationResult.fileInfo!.fileHash,
      mimeType: file.type,
      fileSize: file.size,
      fileType: this.getFileType(file.type),
      status: 'processing',
      accessLevel,
      scanStatus: 'pending',
      createdAt: new Date(),
      updatedAt: new Date(),
      expiryDate,
      metadata: metadata || {},
    };

    // Simulate file upload to storage
    try {
      // Convert file to buffer for storage
      const fileBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(fileBuffer);

      // Upload to storage
      await storageClient.uploadFile(storageKey, buffer, {
        userId,
        originalFilename: file.name,
        mimeType: file.type,
        fileHash: fileMetadata.fileHash,
      });

      // Simulate virus scanning
      const scanResult = await this.simulateVirusScan(buffer);
      fileMetadata.scanStatus = scanResult.status;
      fileMetadata.scanTimestamp = new Date();
      fileMetadata.scanDetails = scanResult.details;

      if (scanResult.status === 'infected') {
        fileMetadata.status = 'infected';
        await this.quarantineFile(fileId, 'Malware detected during upload', scanResult.details || '');
        throw new Error('File contains malware and has been quarantined');
      } else if (scanResult.status === 'quarantined') {
        fileMetadata.status = 'quarantined';
        await this.quarantineFile(fileId, 'Suspicious file detected during upload', scanResult.details || '');
        throw new Error('File is suspicious and has been quarantined for review');
      } else {
        fileMetadata.status = 'completed';
      }

      // Store file metadata
      fileStorage.set(fileId, fileMetadata);

      // Log activity
      await this.logFileActivity({
        fileId: fileId,
        userId: userId,
        userEmail: user.email,
        userRole: user.role,
        action: 'upload',
        ipAddress: '0.0.0.0', // Would be populated from request in real implementation
        userAgent: 'unknown',
        timestamp: new Date(),
        status: 'success',
        metadata: {
          fileSize: file.size,
          mimeType: file.type,
          scanStatus: fileMetadata.scanStatus,
        },
      });

      return fileMetadata;
    } catch (error) {
      // Log failed upload
      await this.logFileActivity({
        fileId: fileId,
        userId: userId,
        userEmail: user.email,
        userRole: user.role,
        action: 'upload',
        ipAddress: '0.0.0.0',
        userAgent: 'unknown',
        timestamp: new Date(),
        status: 'failure',
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
      });

      throw error;
    }
  }

  private static getFileType(mimeType: string): string {
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('application/pdf')) return 'document';
    if (mimeType.includes('word') || mimeType.includes('excel') || mimeType.includes('csv')) return 'document';
    return 'other';
  }

  private static async simulateVirusScan(fileData: Buffer): Promise<{ status: FileScanStatus; details?: string }> {
    // In a real implementation, this would call VirusTotal API or ClamAV
    // For now, we'll simulate some basic checks

    // Check for common malware signatures (simplified)
    const malwareSignatures = [
      Buffer.from('X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'),
      Buffer.from('malware-test-pattern'),
    ];

    for (const signature of malwareSignatures) {
      if (fileData.includes(signature)) {
        return { status: 'infected', details: 'Known malware signature detected' };
      }
    }

    // Check for suspicious file patterns
    const suspiciousPatterns = [
      /<script[^>]*>/i,
      /eval\(/i,
      /document\.write\(/i,
      /onload\s*=/i,
    ];

    const fileContent = fileData.toString('utf8', 0, Math.min(1000, fileData.length));
    for (const pattern of suspiciousPatterns) {
      if (pattern.test(fileContent)) {
        return { status: 'quarantined', details: 'Suspicious content detected' };
      }
    }

    // Randomly quarantine 1% of files for testing quarantine system
    if (Math.random() < 0.01) {
      return { status: 'quarantined', details: 'Random quarantine for testing' };
    }

    return { status: 'clean', details: 'No threats detected' };
  }

  static async generateSignedUrl(fileId: string, expiresIn: number = 3600): Promise<string> {
    const fileMetadata = fileStorage.get(fileId);
    if (!fileMetadata) {
      throw new Error('File not found');
    }

    if (fileMetadata.status !== 'completed') {
      throw new Error('File is not available for download');
    }

    return storageClient.generateSignedUrl(fileMetadata.storageKey, expiresIn);
  }

  static async downloadFile(fileId: string): Promise<{ fileData: Buffer; metadata: FileMetadata }> {
    const fileMetadata = fileStorage.get(fileId);
    if (!fileMetadata) {
      throw new Error('File not found');
    }

    if (fileMetadata.status !== 'completed') {
      throw new Error('File is not available for download');
    }

    // Check if file needs re-scanning (e.g., if scan is outdated)
    if (fileMetadata.scanStatus === 'pending' || !fileMetadata.scanTimestamp) {
      const fileData = await storageClient.downloadFile(fileMetadata.storageKey);
      const scanResult = await this.simulateVirusScan(fileData);
      
      if (scanResult.status === 'infected') {
        await this.quarantineFile(fileId, 'Malware detected during download', scanResult.details || '');
        throw new Error('File contains malware and has been quarantined');
      }
    }

    const fileData = await storageClient.downloadFile(fileMetadata.storageKey);
    return { fileData, metadata: fileMetadata };
  }

  static async getFileMetadata(fileId: string): Promise<FileMetadata | undefined> {
    return fileStorage.get(fileId);
  }

  static async getUserFiles(userId: string, page: number = 1, pageSize: number = 20): Promise<{ files: FileMetadata[]; totalCount: number }> {
    const allFiles = Array.from(fileStorage.values()).filter((file) => file.userId === userId && file.status !== 'deleted');
    const totalCount = allFiles.length;
    
    const startIndex = (page - 1) * pageSize;
    const paginatedFiles = allFiles.slice(startIndex, startIndex + pageSize);
    
    return { files: paginatedFiles, totalCount };
  }

  static async shareFile(
    fileId: string,
    requestingUserId: string,
    targetUserId: string,
    permissionLevel: FilePermissionLevel = 'read',
    expiresAt?: Date
  ): Promise<FileAccessPermission> {
    const fileMetadata = fileStorage.get(fileId);
    if (!fileMetadata) {
      throw new Error('File not found');
    }

    // Check if requesting user has permission to share
    if (fileMetadata.userId !== requestingUserId) {
      const existingPermission = Array.from(fileAccessStorage.values()).find(
        (p) => p.fileId === fileId && p.userId === requestingUserId && p.permissionLevel === 'manage'
      );
      
      if (!existingPermission) {
        throw new Error('You do not have permission to share this file');
      }
    }

    const targetUser = UserService.findById(targetUserId);
    if (!targetUser) {
      throw new Error('Target user not found');
    }

    const permissionId = uuidv4();
    const accessToken = this.generateAccessToken();

    const permission: FileAccessPermission = {
      id: permissionId,
      fileId,
      userId: targetUserId,
      permissionLevel,
      sharedBy: requestingUserId,
      sharedAt: new Date(),
      expiresAt,
      accessToken,
    };

    fileAccessStorage.set(permissionId, permission);

    // Log activity
    await this.logFileActivity({
      fileId: fileId,
      userId: requestingUserId,
      userEmail: UserService.findById(requestingUserId)?.email,
      userRole: UserService.findById(requestingUserId)?.role,
      action: 'share',
      ipAddress: '0.0.0.0',
      userAgent: 'unknown',
      timestamp: new Date(),
      status: 'success',
      metadata: {
        targetUserId,
        permissionLevel,
        expiresAt,
      },
    });

    return permission;
  }

  static async getFilePermissions(fileId: string): Promise<FileAccessPermission[]> {
    return Array.from(fileAccessStorage.values()).filter((p) => p.fileId === fileId);
  }

  static async revokeFileAccess(permissionId: string, requestingUserId: string): Promise<void> {
    const permission = fileAccessStorage.get(permissionId);
    if (!permission) {
      throw new Error('Permission not found');
    }

    const fileMetadata = fileStorage.get(permission.fileId);
    if (!fileMetadata) {
      throw new Error('File not found');
    }

    // Check if requesting user has permission to revoke
    if (fileMetadata.userId !== requestingUserId && permission.sharedBy !== requestingUserId) {
      throw new Error('You do not have permission to revoke this access');
    }

    fileAccessStorage.delete(permissionId);

    // Log activity
    await this.logFileActivity({
      fileId: permission.fileId,
      userId: requestingUserId,
      userEmail: UserService.findById(requestingUserId)?.email,
      userRole: UserService.findById(requestingUserId)?.role,
      action: 'share',
      ipAddress: '0.0.0.0',
      userAgent: 'unknown',
      timestamp: new Date(),
      status: 'success',
      metadata: {
        action: 'revoke',
        targetUserId: permission.userId,
      },
    });
  }

  static async deleteFile(fileId: string, userId: string, permanent: boolean = false): Promise<void> {
    const fileMetadata = fileStorage.get(fileId);
    if (!fileMetadata) {
      throw new Error('File not found');
    }

    // Check if user has permission to delete
    if (fileMetadata.userId !== userId) {
      const permission = Array.from(fileAccessStorage.values()).find(
        (p) => p.fileId === fileId && p.userId === userId && p.permissionLevel === 'manage'
      );
      
      if (!permission) {
        throw new Error('You do not have permission to delete this file');
      }
    }

    if (permanent) {
      // Permanent deletion
      await storageClient.deleteFile(fileMetadata.storageKey);
      fileStorage.delete(fileId);
      
      // Remove all permissions
      const permissions = Array.from(fileAccessStorage.values()).filter((p) => p.fileId === fileId);
      permissions.forEach((p) => fileAccessStorage.delete(p.id));
    } else {
      // Soft delete
      fileMetadata.status = 'deleted';
      fileMetadata.deletedAt = new Date();
      fileStorage.set(fileId, fileMetadata);
    }

    // Log activity
    await this.logFileActivity({
      fileId: fileId,
      userId: userId,
      userEmail: UserService.findById(userId)?.email,
      userRole: UserService.findById(userId)?.role,
      action: 'delete',
      ipAddress: '0.0.0.0',
      userAgent: 'unknown',
      timestamp: new Date(),
      status: 'success',
      metadata: {
        permanentDeletion: permanent,
      },
    });
  }

  static async quarantineFile(fileId: string, reason: string, detectedThreats: string): Promise<void> {
    const fileMetadata = fileStorage.get(fileId);
    if (!fileMetadata) {
      throw new Error('File not found');
    }

    // Update file status
    fileMetadata.status = 'quarantined';
    fileMetadata.scanStatus = 'quarantined';
    fileMetadata.scanDetails = detectedThreats;
    fileStorage.set(fileId, fileMetadata);

    // Add to quarantine storage
    const user = UserService.findById(fileMetadata.userId);
    const quarantineInfo: QuarantineFileInfo = {
      fileId: fileId,
      originalFilename: fileMetadata.originalFilename,
      userId: fileMetadata.userId,
      userEmail: user?.email || 'unknown',
      quarantineDate: new Date(),
      reason: reason,
      detectedThreats: detectedThreats.split(','),
      fileSize: fileMetadata.fileSize,
      mimeType: fileMetadata.mimeType,
    };

    quarantineStorage.set(fileId, quarantineInfo);

    // Log activity
    await this.logFileActivity({
      fileId: fileId,
      userId: fileMetadata.userId,
      userEmail: user?.email,
      userRole: user?.role,
      action: 'quarantine',
      ipAddress: '0.0.0.0',
      userAgent: 'unknown',
      timestamp: new Date(),
      status: 'success',
      metadata: {
        reason: reason,
        detectedThreats: detectedThreats,
      },
    });
  }

  static async getQuarantinedFiles(): Promise<QuarantineFileInfo[]> {
    return Array.from(quarantineStorage.values());
  }

  static async reviewQuarantinedFile(
    fileId: string,
    adminUserId: string,
    action: 'approve' | 'reject',
    adminNotes?: string
  ): Promise<void> {
    const quarantineInfo = quarantineStorage.get(fileId);
    if (!quarantineInfo) {
      throw new Error('Quarantined file not found');
    }

    const fileMetadata = fileStorage.get(fileId);
    if (!fileMetadata) {
      throw new Error('File metadata not found');
    }

    const adminUser = UserService.findById(adminUserId);
    if (!adminUser || adminUser.role !== 'admin') {
      throw new Error('Only admins can review quarantined files');
    }

    if (action === 'approve') {
      // Approve the file - make it available
      fileMetadata.status = 'completed';
      fileMetadata.scanStatus = 'clean';
      fileMetadata.scanDetails = 'Approved by admin after review';
      fileStorage.set(fileId, fileMetadata);
      quarantineStorage.delete(fileId);
    } else {
      // Reject the file - mark as infected
      fileMetadata.status = 'infected';
      fileMetadata.scanStatus = 'infected';
      fileMetadata.scanDetails = `Rejected by admin: ${adminNotes || 'Malicious content confirmed'}`;
      fileStorage.set(fileId, fileMetadata);
      quarantineStorage.delete(fileId);
    }

    // Log activity
    await this.logFileActivity({
      fileId: fileId,
      userId: adminUserId,
      userEmail: adminUser.email,
      userRole: adminUser.role,
      action: 'quarantine',
      ipAddress: '0.0.0.0',
      userAgent: 'unknown',
      timestamp: new Date(),
      status: 'success',
      metadata: {
        action: action,
        adminNotes: adminNotes,
        originalReason: quarantineInfo.reason,
      },
    });
  }

  static async getUserStorageQuota(userId: string): Promise<StorageQuota> {
    const user = UserService.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Calculate used storage
    const userFiles = Array.from(fileStorage.values()).filter(
      (file) => file.userId === userId && file.status !== 'deleted'
    );
    
    const usedStorage = userFiles.reduce((total, file) => total + file.fileSize, 0);
    const fileCount = userFiles.length;

    // Determine quota based on user role
    let totalStorage: number;
    let maxFiles: number;

    switch (user.role) {
      case 'admin':
        totalStorage = PREMIUM_STORAGE_QUOTA;
        maxFiles = 10000;
        break;
      case 'dealer':
        totalStorage = PREMIUM_STORAGE_QUOTA;
        maxFiles = 5000;
        break;
      case 'customer':
      default:
        totalStorage = FREE_STORAGE_QUOTA;
        maxFiles = 1000;
        break;
    }

    return {
      userId,
      orgId: userFiles[0]?.orgId, // Simple approach - would be more sophisticated in real implementation
      usedStorage,
      totalStorage,
      fileCount,
      maxFiles,
    };
  }

  static async checkStorageQuota(userId: string, fileSize: number): Promise<boolean> {
    const quota = await this.getUserStorageQuota(userId);
    return quota.usedStorage + fileSize <= quota.totalStorage && quota.fileCount + 1 <= quota.maxFiles;
  }

  static async cleanupExpiredFiles(): Promise<number> {
    const now = new Date();
    let deletedCount = 0;

    // Clean up expired files
    const files = Array.from(fileStorage.values());
    for (const file of files) {
      if (file.expiryDate && file.expiryDate < now) {
        try {
          await this.deleteFile(file.id, file.userId, true);
          deletedCount++;
        } catch (error) {
          console.error(`Failed to cleanup expired file ${file.id}:`, error);
        }
      }
    }

    // Clean up expired file access permissions
    const permissions = Array.from(fileAccessStorage.values());
    for (const permission of permissions) {
      if (permission.expiresAt && permission.expiresAt < now) {
        fileAccessStorage.delete(permission.id);
        deletedCount++;
      }
    }

    return deletedCount;
  }

  static async cleanupOrphanedFiles(): Promise<number> {
    let deletedCount = 0;

    // Find files that don't have metadata (orphaned storage files)
    const allMetadata = Array.from(fileStorage.values());
    
    // In a real implementation, we would compare with actual storage files
    // For this mock, we'll just ensure consistency
    
    return deletedCount;
  }

  private static generateAccessToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  private static async logFileActivity(activity: FileActivityLog): Promise<void> {
    const activityId = uuidv4();
    activity.id = activityId;
    activity.timestamp = activity.timestamp || new Date();
    fileActivityStorage.set(activityId, activity);

    // Also log to audit service for security events
    try {
      await AuditService.logAuditEvent({
        eventType: AuditEventType.API_ACCESS_DENIED, // Would map to more specific types
        userId: activity.userId,
        userEmail: activity.userEmail,
        userRole: activity.userRole,
        ipAddress: activity.ipAddress,
        userAgent: activity.userAgent,
        resource: `file:${activity.fileId}`,
        resourceId: activity.fileId,
        action: activity.action,
        details: {
          fileAction: activity.action,
          status: activity.status,
          errorMessage: activity.errorMessage,
          metadata: activity.metadata,
        },
        success: activity.status === 'success',
        errorMessage: activity.errorMessage,
        timestamp: activity.timestamp,
      });
    } catch (error) {
      console.error('Failed to log file activity to audit service:', error);
    }
  }

  static async getFileActivity(fileId: string, page: number = 1, pageSize: number = 20): Promise<{ activities: FileActivityLog[]; totalCount: number }> {
    const allActivities = Array.from(fileActivityStorage.values()).filter((activity) => activity.fileId === fileId);
    const totalCount = allActivities.length;
    
    const startIndex = (page - 1) * pageSize;
    const paginatedActivities = allActivities.slice(startIndex, startIndex + pageSize);
    
    return { activities: paginatedActivities, totalCount };
  }

  static async getUserActivity(userId: string, page: number = 1, pageSize: number = 20): Promise<{ activities: FileActivityLog[]; totalCount: number }> {
    const allActivities = Array.from(fileActivityStorage.values()).filter((activity) => activity.userId === userId);
    const totalCount = allActivities.length;
    
    const startIndex = (page - 1) * pageSize;
    const paginatedActivities = allActivities.slice(startIndex, startIndex + pageSize);
    
    return { activities: paginatedActivities, totalCount };
  }

  // Helper method for testing
  static getAllFiles(): FileMetadata[] {
    return Array.from(fileStorage.values());
  }

  static clearAllFiles(): void {
    fileStorage.clear();
    fileAccessStorage.clear();
    fileActivityStorage.clear();
    quarantineStorage.clear();
  }
}