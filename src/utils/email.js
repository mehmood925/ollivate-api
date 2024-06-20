const nodemailer = require('nodemailer');
require('dotenv').config();

class emailService {
  static async sendEmail(params) {
    try {
      let transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: process.env.SMTP_PORT,
        auth: {
          user: process.env.SMTP_USERNAME,
          pass: process.env.SMTP_PASSWORD,
        },
      });

      let mailOptions = {
        to: params.email,
        from: process.env.SENDER_EMAIL,
        subject: params.subject,
      };

      if (params.html) {
        mailOptions.html = params.html;
      } else {
        mailOptions.text = params.body;
      }

      await transporter.sendMail(mailOptions);
      return 'ok';
    } catch (error) {
      return error;
    }
  }
}
module.exports = { emailService };
