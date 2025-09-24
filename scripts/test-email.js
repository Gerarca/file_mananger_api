const nodemailer = require('nodemailer');

async function createTestAccount() {
  try {
    const testAccount = await nodemailer.createTestAccount();
    
    console.log('✅ Ethereal Email Test Account Created');
    console.log('📧 Email:', testAccount.user);
    console.log('🔑 Password:', testAccount.pass);
    console.log('🌐 Web Interface: https://ethereal.email/');
    console.log('\n📋 SMTP Configuration:');
    console.log('Host: smtp.ethereal.email');
    console.log('Port: 587');
    console.log('Secure: false');
    
    return testAccount;
  } catch (error) {
    console.error('Error creating test account:', error);
  }
}

createTestAccount();