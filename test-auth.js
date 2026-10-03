const testForgotPassword = async () => {
  console.log('--- Testing Forgot Password ---');
  
  // 1. Request OTP
  const forgotRes = await fetch('http://localhost:5000/api/v1/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@jobcircular.gov.bd' }) // Assuming this exists or tests enumeration
  });
  const forgotData = await forgotRes.json();
  console.log('Forgot Password Response:', forgotData);

  // Note: Since we don't have the real OTP from the email (unless we look at DB/console), 
  // testing verify and reset requires reading the DB or console. 
  // The console of the backend should print: [MOCK EMAIL] OTP for admin@jobcircular.gov.bd: 123456
};

testForgotPassword();
