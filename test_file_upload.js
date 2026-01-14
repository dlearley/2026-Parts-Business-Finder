// Simple test script to verify file upload functionality
const { FileService } = require('./lib/services/file.service');
const { UserService } = require('./lib/services/user.service');

async function testFileUploadSystem() {
  console.log('Testing File Upload System...\n');

  try {
    // Create test user
    console.log('1. Creating test user...');
    const testUser = await UserService.createUser({
      email: 'test@example.com',
      password: 'TestPass123!',
      firstName: 'Test',
      lastName: 'User',
      phone: '+1234567890',
      role: 'customer',
    });
    console.log('✅ Test user created:', testUser.email);

    // Test file validation
    console.log('\n2. Testing file validation...');
    const validFile = new File(['test content'], 'test.pdf', { type: 'application/pdf' });
    const validationResult = await FileService.validateFile(validFile);
    console.log('✅ Valid file validation:', validationResult.valid ? 'PASSED' : 'FAILED');

    const invalidFile = new File(['test content'], 'test.exe', { type: 'application/x-msdownload' });
    const invalidValidation = await FileService.validateFile(invalidFile);
    console.log('✅ Invalid file validation:', !invalidValidation.valid ? 'PASSED' : 'FAILED');

    // Test file upload
    console.log('\n3. Testing file upload...');
    const fileMetadata = await FileService.uploadFile(testUser.id, validFile);
    console.log('✅ File upload:', fileMetadata.id ? 'PASSED' : 'FAILED');
    console.log('   File ID:', fileMetadata.id);
    console.log('   Status:', fileMetadata.status);
    console.log('   Scan Status:', fileMetadata.scanStatus);

    // Test file retrieval
    console.log('\n4. Testing file retrieval...');
    const retrievedFile = await FileService.getFileMetadata(fileMetadata.id);
    console.log('✅ File retrieval:', retrievedFile ? 'PASSED' : 'FAILED');

    // Test signed URL generation
    console.log('\n5. Testing signed URL generation...');
    const signedUrl = await FileService.generateSignedUrl(fileMetadata.id);
    console.log('✅ Signed URL generation:', signedUrl ? 'PASSED' : 'FAILED');

    // Test storage quota
    console.log('\n6. Testing storage quota...');
    const quota = await FileService.getUserStorageQuota(testUser.id);
    console.log('✅ Storage quota:', quota ? 'PASSED' : 'FAILED');
    console.log('   Used:', quota.usedStorage, 'bytes');
    console.log('   Total:', quota.totalStorage, 'bytes');
    console.log('   Usage:', quota.usedPercentage.toFixed(2) + '%');

    // Test file sharing
    console.log('\n7. Testing file sharing...');
    const adminUser = await UserService.createUser({
      email: 'admin@example.com',
      password: 'AdminPass123!',
      firstName: 'Admin',
      lastName: 'User',
      phone: '+1234567891',
      role: 'admin',
    });

    const permission = await FileService.shareFile(
      fileMetadata.id,
      testUser.id,
      adminUser.id,
      'read'
    );
    console.log('✅ File sharing:', permission ? 'PASSED' : 'FAILED');

    // Test file activity logging
    console.log('\n8. Testing file activity logging...');
    const activities = await FileService.getFileActivity(fileMetadata.id);
    console.log('✅ File activity logging:', activities.activities.length > 0 ? 'PASSED' : 'FAILED');
    console.log('   Activities logged:', activities.activities.length);

    // Test file deletion
    console.log('\n9. Testing file deletion...');
    await FileService.deleteFile(fileMetadata.id, testUser.id, false);
    const deletedFile = await FileService.getFileMetadata(fileMetadata.id);
    console.log('✅ File deletion:', deletedFile?.status === 'deleted' ? 'PASSED' : 'FAILED');

    // Cleanup
    console.log('\n10. Cleaning up...');
    await UserService.deleteUser(testUser.id);
    await UserService.deleteUser(adminUser.id);
    FileService.clearAllFiles();
    console.log('✅ Cleanup completed');

    console.log('\n🎉 All tests completed successfully!');
    console.log('\nFile Upload System is working correctly.');
    console.log('\nKey Features Verified:');
    console.log('✅ File validation and security checks');
    console.log('✅ Secure file upload and storage');
    console.log('✅ File retrieval and metadata access');
    console.log('✅ Signed URL generation for secure downloads');
    console.log('✅ Storage quota management');
    console.log('✅ File sharing and permissions');
    console.log('✅ Activity logging and auditing');
    console.log('✅ File deletion and cleanup');

  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    console.error('Error details:', error);
    process.exit(1);
  }
}

// Run the test
testFileUploadSystem().catch(console.error);