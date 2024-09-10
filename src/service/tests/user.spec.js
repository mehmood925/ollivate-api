const bcrypt = require('bcrypt');
const { UserService } = require('../user');
const ERROR_CODES = require('../../constant/error-messages');
const { EmailService } = require('../../utils/email');
const { UserDal } = require('../../dal');

jest.mock('../../dal', () => ({
  UserDal: {
    getByIndex: jest.fn(),
  },
}));
jest.mock('bcrypt', () => ({
  hashSync: jest.fn(),
  compare: jest.fn(),
  genSaltSync: jest.fn(),
}));
describe('service/user', () => {
  beforeEach(() => {
    UserDal.getByIndex.mockReset();
  });
  afterEach(() => {
    jest.resetAllMocks();
  });

  describe('register()', () => {
    let registerationDetails = {
      first_name: 'mehmood',
      last_name: 'hussain',
      display_name: 'Mehmood Hussain',
      email: 'mehmoodce@gmail.com',
      password: 'User@gmail1',
      terms_and_conditions_accepted: true,
      registration_code: 'randomcode',
    };

    it(`should throw error ${ERROR_CODES.INVALID_REGISTRATION_CODE.message}`, async () => {
      try {
        registerationDetails.registration_code = 'randomcodes',
        UserDal.getByIndex.mockResolvedValueOnce({ abcd: 'abcd' });
        await UserService.register(registerationDetails);
      } catch (error) {
        expect(error.message).toBeDefined();
        expect(error.message).toEqual(ERROR_CODES.INVALID_REGISTRATION_CODE.message);
      }
    });
    it(`should throw error ${ERROR_CODES.USER_ALREADY_EXISTS.message}`, async () => {
      try {
        registerationDetails.registration_code = 'randomcode',
        UserDal.getByIndex.mockResolvedValueOnce({ abcd: 'abcd' });
        await UserService.register(registerationDetails);
      } catch (error) {
        expect(error.message).toBeDefined();
        expect(error.message).toEqual(ERROR_CODES.USER_ALREADY_EXISTS.message);
      }
    });
  });

  // describe('login()', () => {
  //   const loginCreds = {
  //     email: 'mehmood.hussain@tkxel246.com',
  //     password: 'password',
  //   };

  //   it(`should throw error ${ERROR_CODES.INVALID_EMAIL_PASSWORD.message}`, async () => {
  //     try {
  //       Admin.findOne.mockResolvedValueOnce(null);
  //       await AdminService.login(loginCreds);
  //     } catch (error) {
  //       expect(error.message).toBeDefined();
  //       expect(error.message).toEqual(
  //         ERROR_CODES.INVALID_EMAIL_PASSWORD.message,
  //       );
  //     }
  //   });

  //   it(`should throw error ${ERROR_CODES.INVALID_EMAIL_PASSWORD.message}`, async () => {
  //     try {
  //       Admin.findOne.mockResolvedValueOnce({ password: '123' });
  //       jest.spyOn(bcrypt, 'compare').mockResolvedValueOnce(false);
  //       await AdminService.login(loginCreds);
  //     } catch (error) {
  //       expect(error.message).toBeDefined();
  //       expect(error.message).toEqual(
  //         ERROR_CODES.INVALID_EMAIL_PASSWORD.message,
  //       );
  //     }
  //   });

  //   it(`should login a user`, async () => {
  //     Admin.findOne.mockResolvedValueOnce({ password: '123' });
  //     jest.spyOn(bcrypt, 'compare').mockResolvedValueOnce(true);
  //     issueToken.mockResolvedValueOnce('token');
  //     const response = await AdminService.login(loginCreds);
  //     expect(response).toBeDefined();
  //     expect(typeof response).toBe('string');
  //   });
  // });

  // describe('getProfile()', () => {
  //   it(`should return profile`, async () => {
  //     Admin.findOne.mockResolvedValueOnce({ id: 2 });
  //     const response = await AdminService.getProfile({ id: 2 });
  //     expect(response).toBeDefined();
  //     expect(response).toEqual({ id: 2 });
  //   });
  // });

  // describe('verifyToken()', () => {
  //   it(`should return error while verifying the token`, async () => {
  //     try {
  //       validatePasswordToken.mockResolvedValueOnce(null);
  //       await AdminService.verifyToken({ token: 'asd' });
  //     } catch (error) {
  //       expect(error.message).toBeDefined();
  //       expect(error.message).toEqual(ERROR_CODES.TOKEN_FAILED.message);
  //     }
  //   });

  //   it(`should return error 404 while verifying the token`, async () => {
  //     try {
  //       validatePasswordToken.mockResolvedValueOnce(404);
  //       await AdminService.verifyToken({ token: 'asd' });
  //     } catch (error) {
  //       expect(error.message).toBeDefined();
  //       expect(error.message).toEqual(ERROR_CODES.TOKEN_FAILED.message);
  //     }
  //   });

  //   it(`should fail the token`, async () => {
  //     try {
  //       validatePasswordToken.mockResolvedValueOnce(true);
  //       ResetPasswordTokens.findOne.mockResolvedValueOnce(null);
  //       await AdminService.verifyToken({ token: 'asd' });
  //     } catch (error) {
  //       expect(error.message).toBeDefined();
  //       expect(error.message).toEqual(ERROR_CODES.TOKEN_FAILED.message);
  //     }
  //   });

  //   it(`should verify the token`, async () => {
  //     validatePasswordToken.mockResolvedValueOnce(true);
  //     ResetPasswordTokens.findOne.mockResolvedValueOnce(true);
  //     const response = await AdminService.verifyToken({ token: 'asd' });
  //     expect(response).toBeDefined();
  //     expect(response).toEqual(true);
  //   });
  // });

  // describe('updatePassword()', () => {
  //   it(`should return error ${ERROR_CODES.INVALID_PASSWORD.message}`, async () => {
  //     try {
  //       Admin.findOne.mockResolvedValueOnce(null);
  //       await AdminService.updatePassword({
  //         loggedUser: { id: 2 },
  //         password: 'Mehmood@Curriki1',
  //         newPassword: 'Mehmood@Curriki3',
  //       });
  //     } catch (error) {
  //       expect(error.message).toBeDefined();
  //       expect(error.message).toEqual(ERROR_CODES.INVALID_PASSWORD.message);
  //     }
  //   });

  //   it(`should return error ${ERROR_CODES.INVALID_PASSWORD.message}`, async () => {
  //     try {
  //       Admin.findOne.mockResolvedValueOnce({ password: '123' });
  //       jest.spyOn(bcrypt, 'compare').mockResolvedValueOnce(false);
  //       await AdminService.updatePassword({
  //         loggedUser: { id: 2 },
  //         password: 'Mehmood@Curriki1',
  //         newPassword: 'Mehmood@Curriki3',
  //       });
  //     } catch (error) {
  //       expect(error.message).toBeDefined();
  //       expect(error.message).toEqual(ERROR_CODES.INVALID_PASSWORD.message);
  //     }
  //   });

  //   it(`should return error ${ERROR_CODES.CANNOT_USE_OLD_PASSWORD.message}`, async () => {
  //     try {
  //       Admin.findOne.mockResolvedValueOnce({ password: '123' });
  //       jest.spyOn(bcrypt, 'compare').mockResolvedValueOnce(true);
  //       await AdminService.updatePassword({
  //         loggedUser: { id: 2 },
  //         password: 'Mehmood@Curriki1',
  //         newPassword: 'Mehmood@Curriki1',
  //       });
  //     } catch (error) {
  //       expect(error.message).toBeDefined();
  //       expect(error.message).toEqual(
  //         ERROR_CODES.CANNOT_USE_OLD_PASSWORD.message,
  //       );
  //     }
  //   });

  //   it(`should update admin password`, async () => {
  //     Admin.findOne.mockResolvedValueOnce({ password: 'asd' });
  //     jest.spyOn(bcrypt, 'compare').mockResolvedValueOnce(true);
  //     Admin.update.mockResolvedValueOnce(true);
  //     const response = await AdminService.updatePassword({
  //       loggedUser: { id: 2 },
  //       password: 'Mehmood@Curriki1',
  //       newPassword: 'Mehmood@Curriki3',
  //     });
  //     expect(response).toBeDefined();
  //     expect(response).toEqual(true);
  //   });
  // });

  // describe('forgetPassword()', () => {
  //   it(`should return true`, async () => {
  //     Admin.findOne.mockResolvedValueOnce(null);
  //     const response = await AdminService.forgetPassword({
  //       email: 'Mehmood@Curriki.com',
  //     });
  //     expect(response).toBeDefined();
  //     expect(response).toEqual(true);
  //   });

  //   it(`should return true`, async () => {
  //     Admin.findOne.mockResolvedValueOnce({
  //       id: 1,
  //       email: 'mehmoodce@gmail.com',
  //     });
  //     issueResetPassToken.mockResolvedValueOnce('token');
  //     ResetPasswordTokens.findOne.mockResolvedValueOnce(null);
  //     ResetPasswordTokens.create.mockResolvedValueOnce(true);
  //     jest.spyOn(emailService, 'sendEmail').mockResolvedValueOnce(true);
  //     const response = await AdminService.forgetPassword({
  //       email: 'mehmoodce@gmail.com',
  //     });
  //     expect(response).toBeDefined();
  //     expect(response).toEqual(true);
  //   });

  //   it(`should return true`, async () => {
  //     Admin.findOne.mockResolvedValueOnce({
  //       id: 1,
  //       email: 'mehmoodce@gmail.com',
  //     });
  //     issueResetPassToken.mockResolvedValueOnce('token');
  //     ResetPasswordTokens.findOne.mockResolvedValueOnce({ id: 1 });
  //     ResetPasswordTokens.update.mockResolvedValueOnce(true);
  //     jest.spyOn(emailService, 'sendEmail').mockResolvedValueOnce(true);
  //     const response = await AdminService.forgetPassword({
  //       email: 'mehmoodce@gmail.com',
  //     });
  //     expect(response).toBeDefined();
  //     expect(response).toEqual(true);
  //   });
  // });

  // describe('resetPassword()', () => {
  //   it(`should return error ${ERROR_CODES.RESET_PASS_LINK_EXPIRED.message}`, async () => {
  //     try {
  //       ResetPasswordTokens.findOne.mockResolvedValueOnce(null);
  //       await AdminService.resetPassword({
  //         password: 'Mehmood@Curriki1',
  //         token: 'token',
  //       });
  //     } catch (error) {
  //       expect(error.message).toBeDefined();
  //       expect(error.message).toEqual(
  //         ERROR_CODES.RESET_PASS_LINK_EXPIRED.message,
  //       );
  //     }
  //   });

  //   it(`should return error ${ERROR_CODES.RESET_PASS_LINK_EXPIRED.message}`, async () => {
  //     try {
  //       ResetPasswordTokens.findOne.mockResolvedValueOnce(true);
  //       validatePasswordToken.mockResolvedValueOnce(404);
  //       await AdminService.resetPassword({
  //         password: 'Mehmood@Curriki1',
  //         token: 'token',
  //       });
  //     } catch (error) {
  //       expect(error.message).toBeDefined();
  //       expect(error.message).toEqual(
  //         ERROR_CODES.RESET_PASS_LINK_EXPIRED.message,
  //       );
  //     }
  //   });

  //   it(`should return error ${ERROR_CODES.RESET_PASS_LINK_EXPIRED.message}`, async () => {
  //     try {
  //       ResetPasswordTokens.findOne.mockResolvedValueOnce(true);
  //       validatePasswordToken.mockResolvedValueOnce({
  //         email: 'mehmoodce@gmail.com',
  //       });
  //       Admin.findOne.mockResolvedValueOnce(null);
  //       await AdminService.resetPassword({
  //         password: 'Mehmood@Curriki1',
  //         token: 'token',
  //       });
  //     } catch (error) {
  //       expect(error.message).toBeDefined();
  //       expect(error.message).toEqual(
  //         ERROR_CODES.RESET_PASS_LINK_EXPIRED.message,
  //       );
  //     }
  //   });

  //   it(`should return error ${ERROR_CODES.RESET_PASS_LINK_EXPIRED.message}`, async () => {
  //     ResetPasswordTokens.findOne.mockResolvedValueOnce(true);
  //     validatePasswordToken.mockResolvedValueOnce({
  //       email: 'mehmoodce@gmail.com',
  //     });
  //     Admin.findOne.mockResolvedValueOnce(true);
  //     ResetPasswordTokens.destroy.mockResolvedValueOnce(true);
  //     Admin.update.mockResolvedValueOnce(true);
  //     const response = await AdminService.resetPassword({
  //       password: 'Mehmood@Curriki1',
  //       token: 'token',
  //     });
  //     expect(response).toBeDefined();
  //     expect(response).toEqual(true);
  //   });
  // });
});
