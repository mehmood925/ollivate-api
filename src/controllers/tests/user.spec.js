/* eslint-disable max-len */ jest.mock('../../utils/cache');

// eslint-disable-next-line jest/no-mocks-import
require('../../__mocks__/utils/cache');

const { UserController } = require('../user');
const { UserService } = require('../../service/user');

describe('controller/user', () => {
  describe('register()', () => {
    it('should successfully register user', async () => {
      const result = {};
      const req = {};
      const res = {
        status: jest.fn().mockReturnThis(),
        result,
      };
      const next = jest.fn();
      jest.spyOn(UserService, 'register').mockResolvedValueOnce(result);
      await UserController.register(req, res, next);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.result).toEqual(result);
    });
  });

  describe('login()', () => {
    it('should successfully login user', async () => {
      const result = {};
      const req = {};
      const res = {
        status: jest.fn().mockReturnThis(),
        result,
      };
      const next = jest.fn();
      jest.spyOn(UserService, 'login').mockResolvedValueOnce(result);
      await UserController.login(req, res, next);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.result).toEqual(result);
    });
  });

  describe('adminLogin()', () => {
    it('should successfully login admin user', async () => {
      const result = {};
      const req = {};
      const res = {
        status: jest.fn().mockReturnThis(),
        result,
      };
      const next = jest.fn();
      jest.spyOn(UserService, 'adminLogin').mockResolvedValueOnce(result);
      await UserController.adminLogin(req, res, next);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.result).toEqual(result);
    });
  });

  describe('verifyEmail()', () => {
    it('should successfully verify email of user', async () => {
      const result = {};
      const req = {};
      const res = {
        status: jest.fn().mockReturnThis(),
        result,
      };
      const next = jest.fn();
      jest.spyOn(UserService, 'verifyEmail').mockResolvedValueOnce(result);
      await UserController.verifyEmail(req, res, next);
      expect(res.result).toEqual(result);
    });
  });

  describe('resendCode()', () => {
    it('should successfully resend email verification code', async () => {
      const result = {};
      const req = {};
      const res = {
        status: jest.fn().mockReturnThis(),
        result,
      };
      const next = jest.fn();
      jest.spyOn(UserService, 'resendCode').mockResolvedValueOnce(result);
      await UserController.resendCode(req, res, next);
      expect(res.result).toEqual(result);
    });
  });

  describe('logout()', () => {
    it('should successfully logout user', async () => {
      const result = {};
      const req = {};
      const res = {
        status: jest.fn().mockReturnThis(),
        result,
      };
      const next = jest.fn();
      jest.spyOn(UserService, 'logout').mockResolvedValueOnce(result);
      await UserController.logout(req, res, next);
      expect(res.result).toEqual(result);
    });
  });

  describe('getProfile()', () => {
    it('should successfully get profile of user', async () => {
      const result = {};
      const req = {};
      const res = {
        status: jest.fn().mockReturnThis(),
        result,
      };
      const next = jest.fn();
      jest.spyOn(UserService, 'getProfile').mockResolvedValueOnce(result);
      await UserController.getProfile(req, res, next);
      expect(res.result).toEqual(result);
    });
  });

  describe('updateProfile()', () => {
    it('should successfully update profile of user', async () => {
      const result = {};
      const req = {};
      const res = {
        status: jest.fn().mockReturnThis(),
        result,
      };
      const next = jest.fn();
      jest.spyOn(UserService, 'updateProfile').mockResolvedValueOnce(result);
      await UserController.updateProfile(req, res, next);
      expect(res.result).toEqual(result);
    });
  });

  describe('updatePassword()', () => {
    it('should successfully update password of user', async () => {
      const result = {};
      const req = {};
      const res = {
        status: jest.fn().mockReturnThis(),
        result,
      };
      const next = jest.fn();
      jest.spyOn(UserService, 'updatePassword').mockResolvedValueOnce(result);
      await UserController.updatePassword(req, res, next);
      expect(res.result).toEqual(result);
    });
  });

  describe('forgetPassword()', () => {
    it('should successfully forget password of user', async () => {
      const result = {};
      const req = {};
      const res = {
        status: jest.fn().mockReturnThis(),
        result,
      };
      const next = jest.fn();
      jest.spyOn(UserService, 'forgetPassword').mockResolvedValueOnce(result);
      await UserController.forgetPassword(req, res, next);
      expect(res.result).toEqual(result);
    });
  });

  describe('verifyForgetPasswordCode()', () => {
    it('should successfully verify forgot password of user', async () => {
      const result = {};
      const req = {};
      const res = {
        status: jest.fn().mockReturnThis(),
        result,
      };
      const next = jest.fn();
      jest
        .spyOn(UserService, 'verifyForgetPasswordCode')
        .mockResolvedValueOnce(result);
      await UserController.verifyForgetPasswordCode(req, res, next);
      expect(res.result).toEqual(result);
    });
  });

  describe('resetPassword()', () => {
    it('should successfully reset password of user', async () => {
      const result = {};
      const req = {};
      const res = {
        status: jest.fn().mockReturnThis(),
        result,
      };
      const next = jest.fn();
      jest.spyOn(UserService, 'resetPassword').mockResolvedValueOnce(result);
      await UserController.resetPassword(req, res, next);
      expect(res.result).toEqual(result);
    });
  });

  describe('refreshToken()', () => {
    it('should successfully refresh token of user', async () => {
      const result = {};
      const req = {};
      const res = {
        status: jest.fn().mockReturnThis(),
        result,
      };
      const next = jest.fn();

      jest.spyOn(UserService, 'refreshToken').mockResolvedValueOnce(result);

      await UserController.refreshToken(req, res, next);
      expect(res.result).toEqual(result);
    });
  });

  describe('listFilterDropDownData()', () => {
    it('should successfully listFilterDropDownData', async () => {
      const result = {};
      const req = {};
      const res = {
        status: jest.fn().mockReturnThis(),
        result,
      };
      const next = jest.fn();
      jest
        .spyOn(UserService, 'listFilterDropDownData')
        .mockResolvedValueOnce(result);
      await UserController.listFilterDropDownData(req, res, next);
      expect(res.result).toEqual(result);
    });
  });

  describe('listConsoleUsers()', () => {
    it('should successfully listConsoleUsers', async () => {
      const result = {};
      const req = {};
      const res = {
        status: jest.fn().mockReturnThis(),
        result,
      };
      const next = jest.fn();
      jest.spyOn(UserService, 'listConsoleUsers').mockResolvedValueOnce(result);
      await UserController.listConsoleUsers(req, res, next);
      expect(res.result).toEqual(result);
    });
  });

  describe('updateUser()', () => {
    it('should successfully updateUser', async () => {
      const result = {};
      const req = {};
      const res = {
        status: jest.fn().mockReturnThis(),
        result,
      };
      const next = jest.fn();
      jest.spyOn(UserService, 'updateUser').mockResolvedValueOnce(result);
      await UserController.updateUser(req, res, next);
      expect(res.result).toEqual(result);
    });
  });
});
