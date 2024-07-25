class EmailTemplate {
  static verificationEmailTemplate = (code) => `
    <p>Hello,</p>
    <p>Welcome to Ollivate! We're thrilled to have you join our community of passionate learners. Get ready to transform your study sessions with our gamified approach to mastering anesthesia content.<p>
    <p>Please use the code below to verify your email and start your learning journey:</p>
    <p>${code}</p>
    <p>We look forward to supporting your success and helping you achieve your goals. Let's game your brain and make learning fun!</p>
    <p>Cheering you on,<p>
    <p>The Ollivate Team<p>
  `;

  static forgetPasswordEmailTemplate = (code) => `
    <p>Hello,</p>
    <p>Please use the below mentioned code to verify reset your password:</p>
    <p>${code}</p>
  `;
}

module.exports = EmailTemplate;
