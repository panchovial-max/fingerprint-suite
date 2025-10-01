import { 
  createFingerprintAuth, 
  createTestFingerprint, 
  ImageUtils,
  FingerprintAuth 
} from '../index';

/**
 * Basic usage example of the fingerprint authentication system
 */
async function basicUsageExample() {
  console.log('🔐 Fingerprint Suite - Basic Usage Example\n');

  // Create a new fingerprint authentication system
  const auth = createFingerprintAuth();
  
  // Create a test fingerprint image (in real usage, you'd load from a file or camera)
  const fingerprintImage = createTestFingerprint(300, 300);
  
  console.log('📸 Created test fingerprint image');
  console.log(`   Dimensions: ${fingerprintImage.width}x${fingerprintImage.height}`);
  console.log(`   Format: ${fingerprintImage.format}`);
  console.log(`   Quality: ${fingerprintImage.quality}\n`);

  // Calculate image quality metrics
  const qualityMetrics = await ImageUtils.calculateImageQuality(fingerprintImage);
  console.log('📊 Image Quality Metrics:');
  console.log(`   Contrast: ${qualityMetrics.contrast.toFixed(3)}`);
  console.log(`   Brightness: ${qualityMetrics.brightness.toFixed(3)}`);
  console.log(`   Sharpness: ${qualityMetrics.sharpness.toFixed(3)}`);
  console.log(`   Overall: ${qualityMetrics.overall.toFixed(3)}\n`);

  // Enroll a new user
  const userId = 'user123';
  console.log(`👤 Enrolling user: ${userId}`);
  
  const enrollmentResult = await auth.enrollFingerprint(userId, fingerprintImage);
  
  if (enrollmentResult.success) {
    console.log('✅ Enrollment successful!');
    console.log(`   Template ID: ${enrollmentResult.templateId}`);
    console.log(`   Quality: ${enrollmentResult.quality.toFixed(3)}`);
    console.log(`   Message: ${enrollmentResult.message}\n`);
  } else {
    console.log('❌ Enrollment failed!');
    console.log(`   Message: ${enrollmentResult.message}\n`);
    return;
  }

  // Authenticate the same user
  console.log(`🔍 Authenticating user: ${userId}`);
  
  const authResult = await auth.authenticateFingerprint(fingerprintImage, userId);
  
  if (authResult.success) {
    console.log('✅ Authentication successful!');
    console.log(`   User ID: ${authResult.userId}`);
    console.log(`   Confidence: ${authResult.confidence.toFixed(3)}`);
    console.log(`   Message: ${authResult.message}\n`);
  } else {
    console.log('❌ Authentication failed!');
    console.log(`   Message: ${authResult.message}\n`);
  }

  // Get user templates
  console.log('📋 Getting user templates...');
  const templates = await auth.getUserTemplates(userId);
  console.log(`   Found ${templates.length} template(s) for user ${userId}\n`);

  // Get system statistics
  console.log('📈 System Statistics:');
  const stats = await auth.getSystemStats();
  console.log(`   Total Templates: ${stats.totalTemplates}`);
  console.log(`   Total Users: ${stats.totalUsers}`);
  console.log(`   Average Quality: ${stats.averageQuality.toFixed(3)}\n`);

  console.log('🎉 Basic usage example completed!');
}

/**
 * Advanced usage example with custom configuration
 */
async function advancedUsageExample() {
  console.log('🔐 Fingerprint Suite - Advanced Usage Example\n');

  // Create authentication system with custom configuration
  const auth = createFingerprintAuth();
  
  // Update processor configuration for higher quality requirements
  auth.updateProcessorConfig({
    minQuality: 0.8,
    maxMinutiae: 150,
    minMinutiae: 15,
    imageEnhancement: true,
    noiseReduction: true
  });

  // Update matcher configuration for stricter matching
  auth.updateMatcherConfig({
    matchThreshold: 0.8,
    rotationTolerance: Math.PI / 8, // 22.5 degrees
    translationTolerance: 15 // pixels
  });

  console.log('⚙️  Updated configuration:');
  const config = auth.getConfigurations();
  console.log('   Processor Config:', config.processor);
  console.log('   Matcher Config:', config.matcher);
  console.log('');

  // Create multiple test fingerprints for the same user
  const userId = 'advanced_user';
  const fingerprints = [
    createTestFingerprint(300, 300),
    createTestFingerprint(300, 300),
    createTestFingerprint(300, 300)
  ];

  console.log(`👤 Enrolling ${fingerprints.length} fingerprints for user: ${userId}`);

  // Enroll multiple fingerprints
  for (let i = 0; i < fingerprints.length; i++) {
    const result = await auth.enrollFingerprint(userId, fingerprints[i]);
    console.log(`   Fingerprint ${i + 1}: ${result.success ? '✅' : '❌'} ${result.message}`);
  }

  // Test authentication with different fingerprints
  console.log('\n🔍 Testing authentication with different fingerprints...');
  
  for (let i = 0; i < fingerprints.length; i++) {
    const result = await auth.authenticateFingerprint(fingerprints[i], userId);
    console.log(`   Test ${i + 1}: ${result.success ? '✅' : '❌'} Confidence: ${result.confidence.toFixed(3)}`);
  }

  // Test 1:N matching (search without specifying user)
  console.log('\n🔍 Testing 1:N matching (search all users)...');
  const searchResult = await auth.authenticateFingerprint(fingerprints[0]);
  console.log(`   Search Result: ${searchResult.success ? '✅' : '❌'} User: ${searchResult.userId || 'None'}`);

  console.log('\n🎉 Advanced usage example completed!');
}

/**
 * Error handling example
 */
async function errorHandlingExample() {
  console.log('🔐 Fingerprint Suite - Error Handling Example\n');

  const auth = createFingerprintAuth();

  try {
    // Test with invalid image
    console.log('🧪 Testing with invalid image...');
    const invalidImage = {
      data: Buffer.from([]),
      width: 0,
      height: 0,
      format: 'png' as const,
      quality: 0
    };

    const result = await auth.enrollFingerprint('test_user', invalidImage);
    console.log(`   Result: ${result.success ? '✅' : '❌'} ${result.message}`);

  } catch (error) {
    console.log(`   Error caught: ${error}`);
  }

  try {
    // Test authentication with non-existent user
    console.log('\n🧪 Testing authentication with non-existent user...');
    const fingerprint = createTestFingerprint();
    const result = await auth.authenticateFingerprint(fingerprint, 'non_existent_user');
    console.log(`   Result: ${result.success ? '✅' : '❌'} ${result.message}`);

  } catch (error) {
    console.log(`   Error caught: ${error}`);
  }

  console.log('\n🎉 Error handling example completed!');
}

// Run examples if this file is executed directly
if (require.main === module) {
  (async () => {
    try {
      await basicUsageExample();
      console.log('\n' + '='.repeat(50) + '\n');
      await advancedUsageExample();
      console.log('\n' + '='.repeat(50) + '\n');
      await errorHandlingExample();
    } catch (error) {
      console.error('Example failed:', error);
    }
  })();
}

export {
  basicUsageExample,
  advancedUsageExample,
  errorHandlingExample
};
