class EmailTemplate {
  static verificationEmailTemplate = (code) => `
    <p>Hello,</p>
    <p>Welcome to Ollivate. Get a breakdown of questions from different topics and achieve daily goals!<p>
    <p>Please use the below mentioned code to verify your email:</p>
    <p>${code}</p>
    <p>We look forward to having you on board!</p>
  `;

  static forgetPasswordEmailTemplate = (code) => `
    <p>Hello,</p>
    <p>Please use the below mentioned code to verify reset your password:</p>
    <p>${code}</p>
  `;
}

module.exports = EmailTemplate;
