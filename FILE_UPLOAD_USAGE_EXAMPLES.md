# File Upload System Usage Examples

## Frontend Integration

### File Upload Component

```typescript
// components/FileUpload.tsx
'use client';

import { useState, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';

interface FileUploadProps {
  onUploadSuccess: (fileId: string, signedUrl: string) => void;
  onUploadError: (error: string) => void;
}

export function FileUpload({ onUploadSuccess, onUploadError }: FileUploadProps) {
  const { user, isAuthenticated } = useAuth();
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAuthenticated) {
      setError('Please login to upload files');
      return;
    }

    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file size
    const maxSize = 50 * 1024 * 1024; // 50MB
    if (file.size > maxSize) {
      setError(`File size exceeds maximum limit of ${maxSize / 1024 / 1024}MB`);
      return;
    }

    // Validate file type
    const allowedTypes = [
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

    if (!allowedTypes.includes(file.type)) {
      setError('File type not allowed');
      return;
    }

    try {
      setIsUploading(true);
      setError(null);
      setUploadProgress(0);

      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'documents');
      formData.append('accessLevel', 'private');

      const response = await fetch('/api/files', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Upload failed');
      }

      onUploadSuccess(result.fileId, result.signedUrl);
      setUploadProgress(100);

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setError(errorMessage);
      onUploadError(errorMessage);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="file-upload-component">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        disabled={isUploading || !isAuthenticated}
        accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.jpg,.jpeg,.png,.gif"
      />

      {isUploading && (
        <div className="upload-progress">
          <progress value={uploadProgress} max="100" />
          <span>{uploadProgress}% uploaded</span>
        </div>
      )}

      {error && <div className="upload-error">{error}</div>}

      {!isAuthenticated && (
        <div className="auth-required">
          Please login to upload files
        </div>
      )}
    </div>
  );
}
```

### File Browser Component

```typescript
// components/FileBrowser.tsx
'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';

interface FileMetadata {
  id: string;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  createdAt: string;
  status: string;
  scanStatus: string;
}

export function FileBrowser() {
  const { user, isAuthenticated } = useAuth();
  const [files, setFiles] = useState<FileMetadata[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [totalCount, setTotalCount] = useState(0);

  const fetchFiles = async () => {
    if (!isAuthenticated) return;

    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch(`/api/files?page=${page}&pageSize=${pageSize}`, {
        credentials: 'include',
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Failed to fetch files');
      }

      setFiles(result.files);
      setTotalCount(result.totalCount);

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, [page, isAuthenticated]);

  const handleDownload = async (fileId: string, filename: string) => {
    try {
      const response = await fetch(`/api/files/${fileId}`, {
        credentials: 'include',
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Failed to generate download URL');
      }

      // Open the signed URL in a new tab
      window.open(result.signedUrl, '_blank');

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setError(errorMessage);
    }
  };

  const handleDelete = async (fileId: string) => {
    if (!window.confirm('Are you sure you want to delete this file?')) return;

    try {
      const response = await fetch(`/api/files/${fileId}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Failed to delete file');
      }

      // Refresh the file list
      fetchFiles();

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setError(errorMessage);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
    return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) return '📷';
    if (mimeType === 'application/pdf') return '📄';
    if (mimeType.includes('word') || mimeType.includes('excel') || mimeType.includes('csv')) return '📊';
    return '📁';
  };

  return (
    <div className="file-browser">
      <h2>My Files</h2>

      {error && <div className="error-message">{error}</div>}

      {isLoading ? (
        <div className="loading">Loading files...</div>
      ) : (
        <>
          {files.length === 0 ? (
            <div className="no-files">No files found. Upload your first file!</div>
          ) : (
            <>
              <div className="file-list">
                {files.map((file) => (
                  <div key={file.id} className="file-item">
                    <div className="file-icon">{getFileIcon(file.mimeType)}</div>
                    <div className="file-info">
                      <div className="file-name">{file.originalFilename}</div>
                      <div className="file-meta">
                        <span>{formatFileSize(file.fileSize)}</span>
                        <span>•</span>
                        <span>{formatDate(file.createdAt)}</span>
                        <span>•</span>
                        <span className={`status ${file.status}`}>{file.status}</span>
                        <span>•</span>
                        <span className={`scan-status ${file.scanStatus}`}>{file.scanStatus}</span>
                      </div>
                    </div>
                    <div className="file-actions">
                      <button
                        onClick={() => handleDownload(file.id, file.originalFilename)}
                        disabled={file.status !== 'completed'}
                        title="Download"
                      >
                        📥
                      </button>
                      <button
                        onClick={() => handleDelete(file.id)}
                        title="Delete"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pagination">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  Previous
                </button>
                <span>
                  Page {page} of {Math.ceil(totalCount / pageSize)}
                </span>
                <button
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page * pageSize >= totalCount}
                >
                  Next
                </button>
              </div>
            </>
          )}
        </>
      )}

      {!isAuthenticated && (
        <div className="auth-required">
          Please login to view your files
        </div>
      )}
    </div>
  );
}
```

### File Sharing Component

```typescript
// components/FileSharing.tsx
'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';

interface FilePermission {
  id: string;
  userId: string;
  permissionLevel: 'read' | 'write' | 'manage';
  sharedBy: string;
  sharedAt: string;
  expiresAt?: string;
  accessToken?: string;
}

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}

export function FileSharing({ fileId }: { fileId: string }) {
  const { user, isAuthenticated } = useAuth();
  const [permissions, setPermissions] = useState<FilePermission[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [permissionLevel, setPermissionLevel] = useState<'read' | 'write' | 'manage'>('read');
  const [expiryDate, setExpiryDate] = useState('');

  const fetchPermissions = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch(`/api/files/${fileId}/share`, {
        credentials: 'include',
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Failed to fetch permissions');
      }

      setPermissions(result.permissions);

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      // This would be replaced with your actual user listing endpoint
      const response = await fetch('/api/users', {
        credentials: 'include',
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Failed to fetch users');
      }

      setUsers(result.users);

    } catch (error) {
      console.error('Failed to fetch users:', error);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchPermissions();
      fetchUsers();
    }
  }, [fileId, isAuthenticated]);

  const handleShare = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedUserId) {
      setError('Please select a user');
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch(`/api/files/${fileId}/share`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: selectedUserId,
          permissionLevel,
          expiresAt: expiryDate || null,
        }),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Failed to share file');
      }

      // Refresh permissions
      fetchPermissions();
      
      // Reset form
      setSelectedUserId('');
      setPermissionLevel('read');
      setExpiryDate('');

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRevoke = async (permissionId: string) => {
    if (!window.confirm('Are you sure you want to revoke this access?')) return;

    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch(`/api/files/${fileId}/share/${permissionId}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Failed to revoke access');
      }

      // Refresh permissions
      fetchPermissions();

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const getUserEmail = (userId: string) => {
    const user = users.find((u) => u.id === userId);
    return user ? user.email : 'Unknown User';
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  return (
    <div className="file-sharing">
      <h3>Share File</h3>

      {error && <div className="error-message">{error}</div>}

      <form onSubmit={handleShare} className="share-form">
        <div className="form-group">
          <label htmlFor="user">User:</label>
          <select
            id="user"
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            disabled={isLoading}
          >
            <option value="">Select a user</option>
            {users
              .filter((u) => u.id !== user?.id) // Don't show current user
              .map((user) => (
                <option key={user.id} value={user.id}>
                  {user.email} ({user.firstName} {user.lastName})
                </option>
              ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="permission">Permission:</label>
          <select
            id="permission"
            value={permissionLevel}
            onChange={(e) => setPermissionLevel(e.target.value as 'read' | 'write' | 'manage')}
            disabled={isLoading}
          >
            <option value="read">Read Only</option>
            <option value="write">Read & Write</option>
            <option value="manage">Full Access</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="expiry">Expiry Date (optional):</label>
          <input
            type="datetime-local"
            id="expiry"
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
            disabled={isLoading}
          />
        </div>

        <button type="submit" disabled={isLoading || !selectedUserId}>
          {isLoading ? 'Sharing...' : 'Share File'}
        </button>
      </form>

      <div className="current-permissions">
        <h4>Current Access ({permissions.length})</h4>

        {isLoading ? (
          <div className="loading">Loading permissions...</div>
        ) : (
          <>
            {permissions.length === 0 ? (
              <div className="no-permissions">No shared access for this file</div>
            ) : (
              <table className="permissions-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Permission</th>
                    <th>Shared By</th>
                    <th>Shared At</th>
                    <th>Expires</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {permissions.map((permission) => (
                    <tr key={permission.id}>
                      <td>{getUserEmail(permission.userId)}</td>
                      <td>{permission.permissionLevel}</td>
                      <td>{getUserEmail(permission.sharedBy)}</td>
                      <td>{formatDate(permission.sharedAt)}</td>
                      <td>
                        {permission.expiresAt 
                          ? formatDate(permission.expiresAt)
                          : 'Never'}
                      </td>
                      <td>
                        <button
                          onClick={() => handleRevoke(permission.id)}
                          disabled={isLoading}
                          title="Revoke Access"
                        >
                          🚫
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </div>

      {!isAuthenticated && (
        <div className="auth-required">
          Please login to share files
        </div>
      )}
    </div>
  );
}
```

### Storage Quota Component

```typescript
// components/StorageQuota.tsx
'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';

export function StorageQuota() {
  const { user, isAuthenticated } = useAuth();
  const [quota, setQuota] = useState<{
    usedStorage: number;
    totalStorage: number;
    usedPercentage: number;
    fileCount: number;
    maxFiles: number;
    fileCountPercentage: number;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchQuota = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch('/api/storage/quota', {
        credentials: 'include',
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Failed to fetch storage quota');
      }

      setQuota(result.quota);

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchQuota();
    }
  }, [isAuthenticated]);

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
    return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
  };

  const getStorageColor = (percentage: number) => {
    if (percentage < 70) return '#4CAF50'; // Green
    if (percentage < 90) return '#FFC107'; // Yellow
    return '#F44336'; // Red
  };

  return (
    <div className="storage-quota">
      <h3>Storage Usage</h3>

      {error && <div className="error-message">{error}</div>}

      {isLoading ? (
        <div className="loading">Loading storage information...</div>
      ) : (
        <>
          {quota ? (
            <div className="quota-details">
              <div className="storage-bar">
                <div
                  className="storage-fill"
                  style={
                    width: `${quota.usedPercentage}%`,
                    backgroundColor: getStorageColor(quota.usedPercentage)
                  }
                />
                <div className="storage-text">
                  {formatBytes(quota.usedStorage)} / {formatBytes(quota.totalStorage)} 
                  ({quota.usedPercentage}%)
                </div>
              </div>

              <div className="file-count">
                <div className="file-count-bar">
                  <div
                    className="file-count-fill"
                    style={
                      width: `${quota.fileCountPercentage}%`,
                      backgroundColor: getStorageColor(quota.fileCountPercentage)
                    }
                  />
                </div>
                <div className="file-count-text">
                  {quota.fileCount} / {quota.maxFiles} files
                </div>
              </div>

              <div className="quota-summary">
                <div className="summary-item">
                  <span className="label">Used:</span>
                  <span className="value">{formatBytes(quota.usedStorage)}</span>
                </div>
                <div className="summary-item">
                  <span className="label">Available:</span>
                  <span className="value">
                    {formatBytes(quota.totalStorage - quota.usedStorage)}
                  </span>
                </div>
                <div className="summary-item">
                  <span className="label">Files:</span>
                  <span className="value">{quota.fileCount} / {quota.maxFiles}</span>
                </div>
              </div>

              {quota.usedPercentage > 90 && (
                <div className="quota-warning">
                  ⚠️ Warning: You're using over 90% of your storage quota!
                </div>
              )}

              {quota.fileCountPercentage > 90 && (
                <div className="quota-warning">
                  ⚠️ Warning: You're approaching your file count limit!
                </div>
              )}
            </div>
          ) : (
            <div className="no-quota">Storage information not available</div>
          )}
        </>
      )}

      {!isAuthenticated && (
        <div className="auth-required">
          Please login to view storage information
        </div>
      )}
    </div>
  );
}
```

### Admin Quarantine Management

```typescript
// components/AdminQuarantine.tsx
'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';

interface QuarantinedFile {
  fileId: string;
  originalFilename: string;
  userId: string;
  userEmail: string;
  quarantineDate: string;
  reason: string;
  detectedThreats: string[];
  fileSize: number;
  mimeType: string;
}

export function AdminQuarantine() {
  const { user, isAuthenticated } = useAuth();
  const [files, setFiles] = useState<QuarantinedFile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<QuarantinedFile | null>(null);
  const [action, setAction] = useState<'approve' | 'reject'>('approve');
  const [adminNotes, setAdminNotes] = useState('');

  const fetchQuarantinedFiles = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch('/api/admin/quarantine', {
        credentials: 'include',
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Failed to fetch quarantined files');
      }

      setFiles(result.files);

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && user?.role === 'admin') {
      fetchQuarantinedFiles();
    }
  }, [isAuthenticated, user]);

  const handleReview = async () => {
    if (!selectedFile) return;

    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch(`/api/admin/quarantine/${selectedFile.fileId}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action,
          adminNotes,
        }),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Failed to review file');
      }

      // Refresh the list
      fetchQuarantinedFiles();
      
      // Close the modal
      setSelectedFile(null);
      setAdminNotes('');

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
    return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
  };

  return (
    <div className="admin-quarantine">
      <h2>Quarantine Management</h2>

      {error && <div className="error-message">{error}</div>}

      {isLoading ? (
        <div className="loading">Loading quarantined files...</div>
      ) : (
        <>
          {files.length === 0 ? (
            <div className="no-files">No quarantined files found</div>
          ) : (
            <>
              <div className="quarantine-summary">
                <span>{files.length} files in quarantine</span>
                <button onClick={() => fetchQuarantinedFiles()} disabled={isLoading}>
                  🔄 Refresh
                </button>
              </div>

              <table className="quarantine-table">
                <thead>
                  <tr>
                    <th>Filename</th>
                    <th>User</th>
                    <th>Date</th>
                    <th>Reason</th>
                    <th>Threats</th>
                    <th>Size</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {files.map((file) => (
                    <tr key={file.fileId}>
                      <td>{file.originalFilename}</td>
                      <td>{file.userEmail}</td>
                      <td>{formatDate(file.quarantineDate)}</td>
                      <td>{file.reason}</td>
                      <td>{file.detectedThreats.join(', ')}</td>
                      <td>{formatBytes(file.fileSize)}</td>
                      <td>
                        <button
                          onClick={() => {
                            setSelectedFile(file);
                            setAction('approve');
                          }}
                          disabled={isLoading}
                          className="approve-btn"
                        >
                          ✅ Approve
                        </button>
                        <button
                          onClick={() => {
                            setSelectedFile(file);
                            setAction('reject');
                          }}
                          disabled={isLoading}
                          className="reject-btn"
                        >
                          ❌ Reject
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </>
      )}

      {selectedFile && (
        <div className="review-modal">
          <div className="modal-content">
            <h3>Review Quarantined File</h3>

            <div className="file-info">
              <div className="info-row">
                <span className="label">Filename:</span>
                <span className="value">{selectedFile.originalFilename}</span>
              </div>
              <div className="info-row">
                <span className="label">User:</span>
                <span className="value">{selectedFile.userEmail}</span>
              </div>
              <div className="info-row">
                <span className="label">Quarantine Date:</span>
                <span className="value">{formatDate(selectedFile.quarantineDate)}</span>
              </div>
              <div className="info-row">
                <span className="label">Reason:</span>
                <span className="value">{selectedFile.reason}</span>
              </div>
              <div className="info-row">
                <span className="label">Detected Threats:</span>
                <span className="value">{selectedFile.detectedThreats.join(', ')}</span>
              </div>
              <div className="info-row">
                <span className="label">File Size:</span>
                <span className="value">{formatBytes(selectedFile.fileSize)}</span>
              </div>
              <div className="info-row">
                <span className="label">MIME Type:</span>
                <span className="value">{selectedFile.mimeType}</span>
              </div>
            </div>

            <div className="action-selection">
              <label>
                <input
                  type="radio"
                  value="approve"
                  checked={action === 'approve'}
                  onChange={() => setAction('approve')}
                />
                Approve - Make file available
              </label>
              <label>
                <input
                  type="radio"
                  value="reject"
                  checked={action === 'reject'}
                  onChange={() => setAction('reject')}
                />
                Reject - Confirm as malicious
              </label>
            </div>

            <div className="notes-section">
              <label htmlFor="adminNotes">Admin Notes:</label>
              <textarea
                id="adminNotes"
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Add notes about this review..."
              />
            </div>

            <div className="modal-actions">
              <button
                onClick={handleReview}
                disabled={isLoading}
                className={`action-btn ${action}`}
              >
                {isLoading ? 'Processing...' : `Confirm ${action}`}
              </button>
              <button
                onClick={() => setSelectedFile(null)}
                disabled={isLoading}
                className="cancel-btn"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {!isAuthenticated && (
        <div className="auth-required">
          Please login as admin to manage quarantine
        </div>
      )}

      {isAuthenticated && user?.role !== 'admin' && (
        <div className="admin-required">
          Admin access required for quarantine management
        </div>
      )}
    </div>
  );
}
```

## Backend Integration Examples

### Server-Side File Processing

```typescript
// Example: Process uploaded files in a background job
import { FileService } from '@/lib/services/file.service';
import { AuditService } from '@/lib/services/audit.service';

export async function processUploadedFiles() {
  try {
    // Get all files that need processing
    const allFiles = FileService.getAllFiles();
    const filesToProcess = allFiles.filter(
      (file) => file.status === 'processing' && file.scanStatus === 'pending'
    );

    for (const file of filesToProcess) {
      try {
        // Simulate additional processing
        // In a real implementation, this might include:
        // - Additional malware scanning
        // - File metadata extraction
        // - Thumbnail generation for images
        // - Text extraction for documents
        
        // Update file status
        const updatedFile = { ...file, status: 'completed' };
        // FileService.updateFileStatus(updatedFile);
        
        // Log processing completion
        await AuditService.logAuditEvent({
          eventType: 'file_processed',
          userId: file.userId,
          resource: `file:${file.id}`,
          action: 'process',
          success: true,
          details: {
            fileId: file.id,
            originalFilename: file.originalFilename,
            fileSize: file.fileSize,
          },
        });

      } catch (error) {
        console.error(`Failed to process file ${file.id}:`, error);
        
        // Log processing failure
        await AuditService.logAuditEvent({
          eventType: 'file_processing_failed',
          userId: file.userId,
          resource: `file:${file.id}`,
          action: 'process',
          success: false,
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
          details: {
            fileId: file.id,
            originalFilename: file.originalFilename,
          },
        });
      }
    }

  } catch (error) {
    console.error('File processing job failed:', error);
  }
}
```

### Scheduled Cleanup Job

```typescript
// Example: Scheduled cleanup job using cron
import { FileService } from '@/lib/services/file.service';
import { AuditService } from '@/lib/services/audit.service';

export async function scheduledCleanup() {
  console.log('Starting scheduled cleanup...');

  try {
    // Cleanup expired files
    const expiredFilesDeleted = await FileService.cleanupExpiredFiles();
    console.log(`Deleted ${expiredFilesDeleted} expired files`);

    // Cleanup orphaned files
    const orphanedFilesDeleted = await FileService.cleanupOrphanedFiles();
    console.log(`Deleted ${orphanedFilesDeleted} orphaned files`);

    // Log cleanup activity
    await AuditService.logAuditEvent({
      eventType: 'system_maintenance',
      action: 'cleanup',
      success: true,
      details: {
        expiredFilesDeleted,
        orphanedFilesDeleted,
        timestamp: new Date().toISOString(),
      },
    });

    console.log('Scheduled cleanup completed successfully');

  } catch (error) {
    console.error('Scheduled cleanup failed:', error);
    
    await AuditService.logAuditEvent({
      eventType: 'system_error',
      action: 'cleanup',
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
```

### File Activity Monitoring

```typescript
// Example: Monitor file activity for suspicious patterns
import { FileService } from '@/lib/services/file.service';
import { AuditService } from '@/lib/services/audit.service';

export async function monitorFileActivity() {
  try {
    // Get recent file activity
    const allUsers = await UserService.getAllUsers();
    
    for (const user of allUsers) {
      const { activities } = await FileService.getUserActivity(user.id);
      
      // Look for suspicious patterns
      const recentActivities = activities
        .filter(activity => new Date(activity.timestamp) > new Date(Date.now() - 3600000)) // Last hour
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      // Check for rapid successive downloads
      const downloadActivities = recentActivities.filter(a => a.action === 'download');
      if (downloadActivities.length > 10) {
        // Potential data exfiltration
        await AuditService.logAuditEvent({
          eventType: 'suspicious_activity',
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          action: 'monitor',
          success: true,
          details: {
            activityType: 'rapid_downloads',
            count: downloadActivities.length,
            timeframe: '1 hour',
            files: downloadActivities.map(a => a.fileId),
          },
        });
      }

      // Check for unusual access patterns
      const failedAccesses = recentActivities.filter(a => a.status === 'failure' && a.action === 'download');
      if (failedAccesses.length > 5) {
        // Potential brute force or unauthorized access attempts
        await AuditService.logAuditEvent({
          eventType: 'suspicious_activity',
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          action: 'monitor',
          success: true,
          details: {
            activityType: 'failed_access_attempts',
            count: failedAccesses.length,
            timeframe: '1 hour',
          },
        });
      }
    }

  } catch (error) {
    console.error('File activity monitoring failed:', error);
  }
}
```

## Error Handling Best Practices

### Frontend Error Handling

```typescript
// Example: Comprehensive error handling for file operations
async function handleFileOperation(operation: () => Promise<any>, successMessage: string) {
  try {
    setIsLoading(true);
    setError(null);

    const result = await operation();

    if (!result.success) {
      throw new Error(result.message || 'Operation failed');
    }

    // Show success message
    toast.success(successMessage);
    
    // Refresh data if needed
    if (successMessage.includes('upload') || successMessage.includes('delete')) {
      fetchFiles();
    }

    return result;

  } catch (error) {
    let errorMessage = 'An unexpected error occurred';
    let errorType = 'error';

    if (error instanceof Error) {
      errorMessage = error.message;

      // Handle specific error types
      if (error.message.includes('Unauthorized') || error.message.includes('401')) {
        errorMessage = 'Please login to perform this action';
        errorType = 'auth';
      } else if (error.message.includes('Forbidden') || error.message.includes('403')) {
        errorMessage = 'You do not have permission to perform this action';
        errorType = 'permission';
      } else if (error.message.includes('quota')) {
        errorMessage = 'Storage quota exceeded. Please upgrade your plan.';
        errorType = 'quota';
      } else if (error.message.includes('validation')) {
        errorMessage = 'Invalid file. Please check the file type and size.';
        errorType = 'validation';
      } else if (error.message.includes('quarantine')) {
        errorMessage = 'File has been quarantined for security review.';
        errorType = 'security';
      } else if (error.message.includes('malware')) {
        errorMessage = 'File contains malware and cannot be uploaded.';
        errorType = 'security';
      }
    }

    // Show appropriate error message
    if (errorType === 'auth') {
      // Redirect to login or show login prompt
      toast.error(errorMessage);
      // Maybe redirect to login page
    } else if (errorType === 'quota') {
      // Show upgrade prompt
      toast.error(errorMessage, {
        action: {
          label: 'Upgrade Plan',
          onClick: () => navigate('/pricing'),
        },
      });
    } else {
      toast.error(errorMessage);
    }

    setError(errorMessage);
    return null;

  } finally {
    setIsLoading(false);
  }
}
```

### Backend Error Handling

```typescript
// Example: Comprehensive error handling in API routes
export async function POST(request: NextRequest) {
  try {
    // Authentication check
    const authResponse = await withAuth(request);
    if (authResponse) {
      return authResponse;
    }

    // Input validation
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, message: 'No file provided', errors: ['file_required'] },
        { status: 400 }
      );
    }

    // Business logic
    const user = await getUserFromRequest(request);
    const fileMetadata = await FileService.uploadFile(user.userId, file);

    // Success response
    return NextResponse.json(
      {
        success: true,
        message: 'File uploaded successfully',
        fileId: fileMetadata.id,
      },
      { status: 201 }
    );

  } catch (error) {
    console.error('File upload error:', error);

    // Detailed error handling
    if (error instanceof Error) {
      // File validation errors
      if (error.message.includes('validation failed')) {
        return NextResponse.json(
          {
            success: false,
            message: 'File validation failed',
            errors: [error.message],
          },
          { status: 400 }
        );
      }

      // Security errors
      if (error.message.includes('quarantined') || error.message.includes('malware')) {
        return NextResponse.json(
          {
            success: false,
            message: error.message,
            errors: ['security_violation'],
          },
          { status: 403 }
        );
      }

      // Quota errors
      if (error.message.includes('quota')) {
        return NextResponse.json(
          {
            success: false,
            message: error.message,
            errors: ['quota_exceeded'],
          },
          { status: 403 }
        );
      }

      // Permission errors
      if (error.message.includes('permission') || error.message.includes('access')) {
        return NextResponse.json(
          {
            success: false,
            message: error.message,
            errors: ['permission_denied'],
          },
          { status: 403 }
        );
      }

      // Not found errors
      if (error.message.includes('not found')) {
        return NextResponse.json(
          {
            success: false,
            message: error.message,
            errors: ['not_found'],
          },
          { status: 404 }
        );
      }
    }

    // Generic error response
    return NextResponse.json(
      {
        success: false,
        message: 'File upload failed',
        errors: ['internal_server_error'],
      },
      { status: 500 }
    );
  }
}
```

## Performance Optimization

### Frontend Performance

```typescript
// Example: Optimized file list with virtualization
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { FixedSizeList as List } from 'react-window';

interface FileMetadata {
  id: string;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  createdAt: string;
}

export function OptimizedFileList() {
  const { user, isAuthenticated } = useAuth();
  const [files, setFiles] = useState<FileMetadata[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const pageSize = 50;

  const fetchFiles = useCallback(async (pageNum: number) => {
    if (!isAuthenticated) return;

    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch(`/api/files?page=${pageNum}&pageSize=${pageSize}`, {
        credentials: 'include',
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Failed to fetch files');
      }

      if (pageNum === 1) {
        setFiles(result.files);
      } else {
        setFiles((prev) => [...prev, ...result.files]);
      }

      setHasMore(result.files.length === pageSize);

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, pageSize]);

  useEffect(() => {
    fetchFiles(1);
  }, [fetchFiles]);

  const loadMore = () => {
    if (!isLoading && hasMore) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchFiles(nextPage);
    }
  };

  const FileRow = ({ index, style }: { index: number; style: React.CSSProperties }) => {
    const file = files[index];
    
    return (
      <div style={style} className="file-row">
        <div className="file-name">{file.originalFilename}</div>
        <div className="file-size">{formatBytes(file.fileSize)}</div>
        <div className="file-date">{formatDate(file.createdAt)}</div>
      </div>
    );
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
    return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  return (
    <div className="optimized-file-list">
      <h2>My Files</h2>

      {error && <div className="error-message">{error}</div>}

      <div className="list-container">
        <List
          height={600}
          itemCount={files.length}
          itemSize={60}
          width="100%"
          onItemsRendered={({ visibleStopIndex }) => {
            if (visibleStopIndex === files.length - 1 && hasMore) {
              loadMore();
            }
          }}
        >
          {FileRow}
        </List>
      </div>

      {isLoading && <div className="loading-indicator">Loading more files...</div>}

      {!isAuthenticated && (
        <div className="auth-required">
          Please login to view your files
        </div>
      )}
    </div>
  );
}
```

### Backend Performance

```typescript
// Example: Optimized file processing with caching
import { FileService } from '@/lib/services/file.service';
import { cache } from 'react';

// Cache file metadata to reduce database calls
const getCachedFileMetadata = cache(async (fileId: string) => {
  return await FileService.getFileMetadata(fileId);
});

// Cache user storage quota
const getCachedUserQuota = cache(async (userId: string) => {
  return await FileService.getUserStorageQuota(userId);
});

// Example usage in API route
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const fileId = params.id;

    // Use cached metadata
    const fileMetadata = await getCachedFileMetadata(fileId);
    
    if (!fileMetadata) {
      return NextResponse.json(
        { success: false, message: 'File not found' },
        { status: 404 }
      );
    }

    // Generate signed URL (this would typically be cached by the storage provider)
    const signedUrl = await FileService.generateSignedUrl(fileId);

    return NextResponse.json(
      {
        success: true,
        message: 'File metadata retrieved successfully',
        file: fileMetadata,
        signedUrl: signedUrl,
      },
      { status: 200 }
    );

  } catch (error) {
    console.error('Get file error:', error);

    return NextResponse.json(
      {
        success: false,
        message: 'Failed to retrieve file',
        errors: [error instanceof Error ? error.message : 'Unknown error'],
      },
      { status: 500 }
    );
  }
}
```

## Security Best Practices

### Frontend Security

1. **Input Validation**: Always validate on both client and server
2. **Secure File Handling**: Use proper Content-Security-Policy headers
3. **Authentication**: Always include credentials in file requests
4. **Error Handling**: Don't expose sensitive error details to users
5. **Rate Limiting**: Implement client-side rate limiting for uploads

```typescript
// Example: Secure file download with proper headers
export async function downloadFileSecurely(fileId: string, filename: string) {
  try {
    const response = await fetch(`/api/files/${fileId}`, {
      credentials: 'include',
    });

    const result = await response.json();

    if (!result.success) {
      throw new Error(result.message || 'Failed to generate download URL');
    }

    // Create a secure download link
    const downloadLink = document.createElement('a');
    downloadLink.href = result.signedUrl;
    downloadLink.download = filename;
    
    // Security headers would be set by the server
    // Content-Disposition: attachment; filename="filename.pdf"
    // Content-Type: application/pdf
    // X-Content-Type-Options: nosniff
    
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);

  } catch (error) {
    console.error('Secure download failed:', error);
    throw error;
  }
}
```

### Backend Security

1. **Authentication**: Always verify JWT tokens
2. **Authorization**: Check permissions for every operation
3. **Input Validation**: Validate all file uploads
4. **Secure Storage**: Use signed URLs with short expiry
5. **Audit Logging**: Log all file operations

```typescript
// Example: Secure file upload with comprehensive validation
export async function secureFileUpload(userId: string, file: File, metadata: any) {
  // 1. Validate authentication
  const user = await UserService.findById(userId);
  if (!user || !user.isActive) {
    throw new Error('Unauthorized: User not found or inactive');
  }

  // 2. Validate file
  const validationResult = await FileService.validateFile(file);
  if (!validationResult.valid) {
    throw new Error(`File validation failed: ${validationResult.errors.join(', ')}`);
  }

  // 3. Check storage quota
  const quota = await FileService.getUserStorageQuota(userId);
  if (quota.usedStorage + file.size > quota.totalStorage) {
    throw new Error('Storage quota exceeded');
  }

  // 4. Upload file with malware scanning
  const fileMetadata = await FileService.uploadFile(userId, file, 'uploads', 'private', undefined, metadata);

  // 5. Log activity
  await FileService.logFileActivity({
    fileId: fileMetadata.id,
    userId: userId,
    userEmail: user.email,
    userRole: user.role,
    action: 'upload',
    ipAddress: '0.0.0.0', // Would be populated from request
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
}
```

## Integration with Existing Systems

### Authentication Integration

The file upload system integrates seamlessly with the existing JWT authentication system:

```typescript
// Example: Using existing auth middleware
import { withAuth, requireRole } from '@/lib/middleware/auth';

export async function GET(request: NextRequest) {
  // Use existing auth middleware
  const authResponse = await withAuth(request);
  if (authResponse) {
    return authResponse;
  }

  // For admin-only endpoints
  const adminResponse = await requireRole('admin')(request);
  if (adminResponse) {
    return adminResponse;
  }

  // Your file operation logic here
}
```

### Audit Logging Integration

All file operations are automatically logged to the existing audit system:

```typescript
// Example: File operations automatically log to audit service
// This happens internally in FileService methods

// The audit logs include:
// - User information (ID, email, role)
// - IP address and user agent
// - Action type and timestamp
// - Success/failure status
// - Detailed metadata about the operation
```

### Rate Limiting Integration

File uploads are protected by the existing rate limiting system:

```typescript
// Example: Applying rate limiting to file uploads
import { rateLimiter } from '@/lib/security/rate-limiter';

export async function POST(request: NextRequest) {
  // Apply rate limiting
  const ip = getClientIp(request);
  const rateLimitResult = await rateLimiter.consume(ip, 'file_upload');
  
  if (!rateLimitResult.success) {
    return NextResponse.json(
      { success: false, message: 'Too many uploads. Please try again later.' },
      { status: 429 }
    );
  }

  // Continue with file upload
}
```

## Migration Guide

### From Existing Systems

If migrating from an existing file system:

1. **Database Migration**:
   - Create new file tables as specified in the schema
   - Migrate existing file metadata
   - Update file references in other tables

2. **Storage Migration**:
   - Copy files to new S3/MinIO storage
   - Verify file integrity with checksums
   - Update storage keys in database

3. **API Migration**:
   - Update frontend to use new API endpoints
   - Map old file IDs to new format
   - Implement fallback for legacy files

### Data Migration Example

```typescript
// Example: Migration script for existing files
import { FileService } from '@/lib/services/file.service';
import { UserService } from '@/lib/services/user.service';

interface LegacyFile {
  id: string;
  userId: string;
  filename: string;
  path: string;
  size: number;
  createdAt: Date;
}

export async function migrateLegacyFiles(legacyFiles: LegacyFile[]) {
  let successCount = 0;
  let failureCount = 0;

  for (const legacyFile of legacyFiles) {
    try {
      // Check if user exists
      const user = UserService.findById(legacyFile.userId);
      if (!user) {
        console.warn(`User not found for file ${legacyFile.id}, skipping`);
        failureCount++;
        continue;
      }

      // Create mock file object for migration
      const fileExtension = legacyFile.filename.split('.').pop() || '';
      const mimeType = getMimeTypeFromExtension(fileExtension);

      const mockFile = new File(
        ['legacy file content'], 
        legacyFile.filename, 
        { type: mimeType }
      );

      // Upload to new system
      const fileMetadata = await FileService.uploadFile(
        legacyFile.userId,
        mockFile,
        'legacy',
        'private',
        undefined,
        {
          legacyId: legacyFile.id,
          migratedFrom: 'old_system',
          migrationDate: new Date(),
        }
      );

      // Copy actual file content from legacy storage to new storage
      // This would be implementation-specific

      console.log(`Migrated file ${legacyFile.id} to ${fileMetadata.id}`);
      successCount++;

    } catch (error) {
      console.error(`Failed to migrate file ${legacyFile.id}:`, error);
      failureCount++;
    }
  }

  console.log(`Migration complete: ${successCount} success, ${failureCount} failures`);

  return { successCount, failureCount };
}

function getMimeTypeFromExtension(extension: string): string {
  const extensionMap: Record<string, string> = {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    csv: 'text/csv',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
  };

  return extensionMap[extension.toLowerCase()] || 'application/octet-stream';
}
```

## Monitoring and Alerts

### Monitoring Setup

```typescript
// Example: File system monitoring
import { FileService } from '@/lib/services/file.service';
import { AuditService } from '@/lib/services/audit.service';

export async function monitorFileSystem() {
  // Storage capacity monitoring
  const allUsers = await UserService.getAllUsers();
  
  for (const user of allUsers) {
    const quota = await FileService.getUserStorageQuota(user.id);
    
    // Alert if storage is almost full
    if (quota.usedPercentage > 90) {
      await AuditService.logAuditEvent({
        eventType: 'storage_alert',
        userId: user.id,
        userEmail: user.email,
        userRole: user.role,
        action: 'monitor',
        success: true,
        details: {
          usedStorage: quota.usedStorage,
          totalStorage: quota.totalStorage,
          usedPercentage: quota.usedPercentage,
          alertLevel: 'high',
        },
      });

      // In a real system, this would trigger an email notification
      console.log(`ALERT: User ${user.email} is using ${quota.usedPercentage}% of storage`);
    }
  }

  // Quarantine monitoring
  const quarantinedFiles = await FileService.getQuarantinedFiles();
  
  if (quarantinedFiles.length > 0) {
    await AuditService.logAuditEvent({
      eventType: 'quarantine_alert',
      action: 'monitor',
      success: true,
      details: {
        count: quarantinedFiles.length,
        files: quarantinedFiles.map(f => ({ fileId: f.fileId, filename: f.originalFilename })),
      },
    });

    console.log(`ALERT: ${quarantinedFiles.length} files in quarantine requiring review`);
  }

  // Failed upload monitoring
  const recentActivities = await getRecentFileActivities();
  const failedUploads = recentActivities.filter(a => 
    a.action === 'upload' && a.status === 'failure'
  );

  if (failedUploads.length > 5) {
    await AuditService.logAuditEvent({
      eventType: 'upload_failure_alert',
      action: 'monitor',
      success: true,
      details: {
        count: failedUploads.length,
        timeframe: 'last hour',
      },
    });

    console.log(`ALERT: ${failedUploads.length} failed uploads in the last hour`);
  }
}

async function getRecentFileActivities() {
  // This would be implemented to get recent activities
  // For this example, we'll return a mock
  return [];
}
```

### Alert Configuration

```env
# Monitoring Configuration
MONITORING_ENABLED=true
STORAGE_ALERT_THRESHOLD=90
QUARANTINE_ALERT_THRESHOLD=5
UPLOAD_FAILURE_ALERT_THRESHOLD=5

# Email Notifications
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=alerts@yourdomain.com
SMTP_PASS=your-smtp-password
EMAIL_FROM=alerts@yourdomain.com
ADMIN_EMAILS=admin1@yourdomain.com,admin2@yourdomain.com
```

## Performance Testing

### Load Testing Example

```typescript
// Example: Load testing script for file uploads
import { FileService } from '@/lib/services/file.service';
import { UserService } from '@/lib/services/user.service';

export async function runLoadTest() {
  console.log('Starting file upload load test...');

  // Create test users
  const testUsers = [];
  for (let i = 0; i < 10; i++) {
    const user = await UserService.createUser({
      email: `testuser${i}@example.com`,
      password: 'TestPass123!',
      firstName: `Test${i}`,
      lastName: 'User',
      role: 'customer',
    });
    testUsers.push(user);
  }

  console.log(`Created ${testUsers.length} test users`);

  // Test concurrent uploads
  const uploadPromises = [];
  const startTime = Date.now();

  for (let i = 0; i < 100; i++) {
    const user = testUsers[i % testUsers.length];
    const fileSize = 1024 * 1024; // 1MB
    const fileContent = 'x'.repeat(fileSize);
    
    const mockFile = new File(
      [fileContent],
      `testfile${i}.pdf`,
      { type: 'application/pdf' }
    );

    const uploadPromise = FileService.uploadFile(user.id, mockFile)
      .then((metadata) => {
        console.log(`Upload ${i + 1}: Success - ${metadata.id}`);
        return { success: true, time: Date.now() - startTime };
      })
      .catch((error) => {
        console.error(`Upload ${i + 1}: Failed - ${error.message}`);
        return { success: false, error: error.message };
      });

    uploadPromises.push(uploadPromise);

    // Add small delay between uploads to simulate real usage
    if (i % 10 === 0) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  // Wait for all uploads to complete
  const results = await Promise.all(uploadPromises);
  const endTime = Date.now();
  const totalTime = endTime - startTime;

  // Calculate statistics
  const successfulUploads = results.filter(r => r.success).length;
  const failedUploads = results.length - successfulUploads;
  const successRate = (successfulUploads / results.length) * 100;
  const uploadsPerSecond = (results.length / totalTime) * 1000;

  console.log('Load test results:');
  console.log(`- Total uploads: ${results.length}`);
  console.log(`- Successful: ${successfulUploads}`);
  console.log(`- Failed: ${failedUploads}`);
  console.log(`- Success rate: ${successRate.toFixed(2)}%`);
  console.log(`- Total time: ${totalTime}ms`);
  console.log(`- Uploads per second: ${uploadsPerSecond.toFixed(2)}`);

  // Cleanup
  for (const user of testUsers) {
    await UserService.deleteUser(user.id);
  }

  console.log('Load test completed');
}
```

## Troubleshooting Guide

### Common Issues and Solutions

#### File Upload Fails

**Symptom**: Uploads fail with validation errors

**Solutions**:
1. Check file size is within limits (50MB default)
2. Verify file type is allowed (PDF, DOCX, XLSX, CSV, JPG, PNG, GIF)
3. Ensure filename doesn't contain special characters
4. Check storage quota isn't exceeded

#### Download URL Expired

**Symptom**: Download links return 403 Forbidden

**Solutions**:
1. Generate a new signed URL
2. Check server time synchronization
3. Verify URL expiry time (1 hour default)

#### Permission Denied

**Symptom**: Users can't access files they should have access to

**Solutions**:
1. Verify file ownership
2. Check shared permissions
3. Ensure access token is valid (if applicable)
4. Review audit logs for access attempts

#### Quarantined Files

**Symptom**: Files are automatically quarantined

**Solutions**:
1. Review quarantine reason in admin interface
2. Check file content for suspicious patterns
3. Admin can approve/reject quarantined files
4. Files are held for 72 hours before deletion

#### Storage Quota Exceeded

**Symptom**: Uploads fail with quota exceeded error

**Solutions**:
1. Delete unnecessary files
2. Upgrade storage plan
3. Check quota usage in storage dashboard
4. Contact support for temporary increase

### Debugging Tools

#### Audit Logs

```typescript
// Example: Retrieve audit logs for debugging
export async function getFileAuditLogs(fileId: string) {
  const activities = await FileService.getFileActivity(fileId);
  
  console.log('File Activity Log:');
  activities.activities.forEach((activity) => {
    console.log(`[${activity.timestamp}] ${activity.action} by ${activity.userEmail} - ${activity.status}`);
    if (activity.errorMessage) {
      console.log(`  Error: ${activity.errorMessage}`);
    }
    if (activity.metadata) {
      console.log(`  Metadata: ${JSON.stringify(activity.metadata)}`);
    }
  });

  return activities;
}
```

#### Health Check Endpoint

```typescript
// Example: Health check endpoint for monitoring
export async function GET(request: NextRequest) {
  try {
    // Check database connection
    const userCount = UserService.getUserCount();
    
    // Check storage connection
    const fileCount = FileService.getAllFiles().length;
    
    // Check quarantine system
    const quarantineCount = (await FileService.getQuarantinedFiles()).length;

    return NextResponse.json({
      success: true,
      status: 'healthy',
      components: {
        database: 'ok',
        storage: 'ok',
        quarantine: 'ok',
      },
      metrics: {
        userCount,
        fileCount,
        quarantineCount,
      },
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    return NextResponse.json({
      success: false,
      status: 'unhealthy',
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString(),
    }, { status: 500 });
  }
}
```

## Support Resources

### API Documentation

Complete API documentation is available in the `FILE_UPLOAD_SECURITY.md` file and includes:
- Endpoint specifications
- Request/response formats
- Authentication requirements
- Error codes and handling

### Example Applications

Working examples are provided in the usage examples document and include:
- File upload component
- File browser with pagination
- File sharing interface
- Storage quota display
- Admin quarantine management

### Community Support

For questions and discussions:
- GitHub Issues: https://github.com/yourorg/2026-Parts-Business-Finder/issues
- Community Forum: https://community.partsbusinessfinder.com
- Stack Overflow: Use tag `parts-business-finder`

### Professional Support

For enterprise support and consulting:
- Email: support@partsbusinessfinder.com
- Phone: +1 (555) 123-4567
- Priority Support: Available with Enterprise plan

## Conclusion

This comprehensive file upload and storage system provides:
- **Security**: End-to-end protection against malicious uploads
- **Reliability**: Robust storage with backup and recovery
- **Scalability**: Designed for high-volume file operations
- **Compliance**: GDPR and data protection ready
- **Usability**: Intuitive interfaces for users and admins

The system integrates seamlessly with the existing authentication and audit infrastructure while providing a solid foundation for secure file management in the 2026 Parts Business Finder application.