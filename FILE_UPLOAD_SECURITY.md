# File Upload & Storage Security System

## Overview

This document describes the comprehensive, secure file upload and storage infrastructure implemented for the 2026 Parts Business Finder application. The system protects against malicious uploads, unauthorized access, data loss, and ensures reliable file management across the system.

## Architecture

### Components

1. **File Service Layer** (`lib/services/file.service.ts`)
   - Core business logic for file operations
   - File validation and security checks
   - Storage abstraction layer
   - Malware scanning integration
   - Quarantine management
   - Audit logging

2. **API Layer** (`app/api/files/`)
   - RESTful endpoints for file operations
   - Authentication and authorization
   - Rate limiting
   - Input validation

3. **Storage Layer**
   - S3/MinIO compatible interface
   - Encryption at rest
   - Versioning support
   - Lifecycle management

4. **Security Layer**
   - JWT authentication
   - Role-based access control
   - File-level permissions
   - Activity auditing

## Security Features

### 1. File Validation

#### Whitelist Approach
- Only specific MIME types are allowed:
  - Documents: PDF, DOCX, XLSX, CSV
  - Images: JPG, PNG, GIF
- Both file extension and MIME type are validated
- Maximum file size: 50MB (configurable)

#### Security Checks
- **Filename Sanitization**: Removes dangerous characters and patterns
- **Suspicious Pattern Detection**: Blocks filenames with SQL injection, XSS, or other attack patterns
- **File Content Analysis**: Basic scanning for malicious content
- **File Hashing**: SHA-256 hashing to detect duplicates and modifications

### 2. Malware Protection

#### Virus Scanning
- Integrated malware scanning for all uploads
- Simulated scanning in development (would use VirusTotal/ClamAV in production)
- Automatic quarantine of suspicious files

#### Quarantine System
- Suspicious files are automatically quarantined
- Admin review interface for quarantined files
- 72-hour hold period before permanent deletion
- Detailed quarantine logs and notifications

### 3. Access Control

#### Authentication
- JWT-based authentication for all file operations
- Role-based access control (admin, dealer, customer)
- File ownership verification

#### Authorization
- **File-level permissions**: read, write, manage
- **Access levels**: private, shared, public
- **Time-limited access**: Expiry dates for shared files
- **Access tokens**: Secure tokens for anonymous sharing

#### Row-Level Security
- Users can only access their own files by default
- Granular permission system for shared files
- Comprehensive permission checks before all operations

### 4. Secure Storage

#### Storage Providers
- S3-compatible storage (MinIO for development, AWS S3 for production)
- Encryption at rest (AES-256)
- TLS 1.3 for all file transfers

#### Data Protection
- **Signed URLs**: Time-limited download URLs (1-hour expiry)
- **Secure Headers**: Content-Disposition, Cache-Control, X-Content-Type-Options
- **Storage Isolation**: Files stored with unique, non-predictable keys

### 5. Audit & Compliance

#### Comprehensive Logging
- All file operations logged with:
  - User ID, email, role
  - IP address and user agent
  - Timestamp and action type
  - Success/failure status
  - Error messages (if applicable)

#### GDPR Compliance
- Data retention policies
- Right to deletion workflows
- Storage quota management
- Automated cleanup of expired files

## API Endpoints

### File Operations

#### Upload File
```http
POST /api/files
Content-Type: multipart/form-data

Form Data:
- file: (binary file data)
- folder: (optional, default: "uploads")
- accessLevel: (optional, "private"|"shared"|"public", default: "private")
- expiryDate: (optional, ISO date string)
```

**Response:**
```json
{
  "success": true,
  "message": "File uploaded successfully",
  "fileId": "string",
  "signedUrl": "string",
  "expiresAt": "ISO date string"
}
```

#### List User Files
```http
GET /api/files?page=1&pageSize=20
```

**Response:**
```json
{
  "success": true,
  "message": "Files retrieved successfully",
  "files": [
    {
      "id": "string",
      "userId": "string",
      "originalFilename": "string",
      "mimeType": "string",
      "fileSize": number,
      "status": "string",
      "accessLevel": "string",
      "scanStatus": "string",
      "createdAt": "ISO date string",
      "updatedAt": "ISO date string"
    }
  ],
  "totalCount": number,
  "page": number,
  "pageSize": number
}
```

#### Get File Metadata
```http
GET /api/files/{id}
```

#### Download File
```http
GET /api/files/{id}/download
```

**Response:**
```json
{
  "success": true,
  "message": "Download URL generated successfully",
  "fileId": "string",
  "signedUrl": "string",
  "expiresAt": "ISO date string",
  "filename": "string",
  "fileSize": number,
  "mimeType": "string"
}
```

#### Delete File
```http
DELETE /api/files/{id}?permanent=false
```

#### Share File
```http
POST /api/files/{id}/share

{
  "userId": "string",
  "permissionLevel": "read"|"write"|"manage",
  "expiresAt": "optional ISO date string",
  "accessToken": "optional string"
}
```

#### Get File Permissions
```http
GET /api/files/{id}/share
```

#### Revoke File Access
```http
DELETE /api/files/{id}/share/{shareId}
```

#### Get File Activity
```http
GET /api/files/{id}/activity?page=1&pageSize=20
```

### Storage Management

#### Get Storage Quota
```http
GET /api/storage/quota
```

**Response:**
```json
{
  "success": true,
  "message": "Storage quota retrieved successfully",
  "quota": {
    "usedStorage": number,
    "totalStorage": number,
    "usedPercentage": number,
    "fileCount": number,
    "maxFiles": number,
    "fileCountPercentage": number
  }
}
```

### Admin Operations

#### List Quarantined Files
```http
GET /api/admin/quarantine
```

**Response:**
```json
{
  "success": true,
  "message": "Quarantined files retrieved successfully",
  "files": [
    {
      "fileId": "string",
      "originalFilename": "string",
      "userId": "string",
      "userEmail": "string",
      "quarantineDate": "ISO date string",
      "reason": "string",
      "detectedThreats": ["string"],
      "fileSize": number,
      "mimeType": "string"
    }
  ],
  "totalCount": number
}
```

#### Review Quarantined File
```http
POST /api/admin/quarantine/{id}

{
  "action": "approve"|"reject",
  "adminNotes": "optional string"
}
```

## Security Best Practices

### Development

1. **Input Validation**: Always validate file uploads on the server
2. **Secure Storage**: Use S3/MinIO with proper bucket policies
3. **Encryption**: Enable encryption at rest and in transit
4. **Logging**: Log all file operations for auditing
5. **Testing**: Comprehensive test coverage for security scenarios

### Production Deployment

1. **Storage Configuration**:
   - Enable versioning on S3 buckets
   - Configure lifecycle policies
   - Set up cross-region replication for critical files
   - Enable server-side encryption

2. **Security Headers**:
   - Content-Security-Policy
   - X-Content-Type-Options: nosniff
   - X-Frame-Options: DENY
   - Strict-Transport-Security

3. **Monitoring**:
   - Storage usage alerts
   - Failed upload attempts
   - Quarantine activity
   - Unauthorized access attempts

4. **Backup & Recovery**:
   - Daily backups with 30-day retention
   - Test backup restoration monthly
   - Document recovery procedures

## Error Handling

### Common Error Responses

**400 Bad Request**
```json
{
  "success": false,
  "message": "Invalid file type",
  "errors": ["File type application/exe is not allowed"]
}
```

**401 Unauthorized**
```json
{
  "success": false,
  "message": "Unauthorized: No token provided"
}
```

**403 Forbidden**
```json
{
  "success": false,
  "message": "Forbidden: Insufficient permissions"
}
```

**404 Not Found**
```json
{
  "success": false,
  "message": "File not found"
}
```

**500 Internal Server Error**
```json
{
  "success": false,
  "message": "File upload failed",
  "errors": ["Internal server error"]
}
```

## Testing

### Running Tests

```bash
# Run all tests
npm test

# Run file service tests specifically
npm test -- file.service.test.ts

# Run tests with coverage
npm run test:coverage
```

### Test Coverage

The test suite covers:
- File validation (MIME types, size, extensions)
- Malware scanning and quarantine
- File upload and download
- Permission management
- Storage quota enforcement
- Activity logging
- Error handling

## Configuration

### Environment Variables

```env
# File Storage
MAX_FILE_SIZE=52428800  # 50MB in bytes
ALLOWED_MIME_TYPES=application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,image/jpeg,image/png,image/gif

# Storage Quotas
FREE_STORAGE_QUOTA=5368709120  # 5GB in bytes
PREMIUM_STORAGE_QUOTA=1099511627776  # 100GB in bytes

# S3/MinIO Configuration
S3_ENDPOINT=your-s3-endpoint
S3_REGION=your-region
S3_ACCESS_KEY=your-access-key
S3_SECRET_KEY=your-secret-key
S3_BUCKET_NAME=your-bucket-name
S3_USE_SSL=true

# Virus Scanning (for production)
VIRUS_SCANNER=clamav  # or virustotal
VIRUS_SCANNER_API_KEY=your-api-key
```

## Performance Considerations

### Large File Handling
- Multipart uploads for files > 100MB
- Chunked uploads with progress tracking
- Resumable uploads for interrupted transfers

### Caching
- Signed URLs cached for 1 hour
- File metadata caching
- Rate limiting for upload/download operations

### Scalability
- Horizontal scaling for file processing
- Distributed storage architecture
- Load balancing for API endpoints

## Future Enhancements

1. **Advanced Malware Detection**: Integration with multiple antivirus engines
2. **DLP Integration**: Data loss prevention for sensitive files
3. **File Preview**: Secure preview generation for documents and images
4. **Versioning**: Full file version history and recovery
5. **Collaboration**: Real-time collaboration on documents
6. **Advanced Search**: Full-text search within documents
7. **Automated Tagging**: AI-based file categorization and tagging

## Troubleshooting

### Common Issues

**File Upload Fails**
- Check file size limits
- Verify MIME type is allowed
- Ensure authentication token is valid
- Check storage quota

**Download URL Expired**
- Generate a new signed URL
- Check server time synchronization

**Permission Denied**
- Verify file ownership
- Check shared permissions
- Ensure access token is valid (if applicable)

**Quarantined Files**
- Review quarantine reason
- Admin can approve/reject quarantined files
- Files are held for 72 hours before deletion

## Support

For security issues or questions:
- Email: security@partsbusinessfinder.com
- Support: support@partsbusinessfinder.com

## License

[Your License Here]

## Version

**Version**: 1.0.0
**Last Updated**: January 14, 2026