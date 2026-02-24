const { UserService } = require('../service/user');
const { getUserPermissions } = require('../utils/authorization');
const { logger } = require('../utils/logger');
const { responseHandler } = require('../utils/response');
const { QuestController } = require('./quest');
const { Parser } = require('json2csv');
const CustomError = require('../utils/error');
const errorMessages = require('../constant/error-messages');
const { CONSTANTS } = require('../constant/constant');
const parser = new Parser();

class UserController {
  static async register(req, res, next) {
    try {
      const result = await UserService.register(req.body);
      const {accessToken, refreshToken, verificationExpiry, userId, timezone, userUUID, roleId} = result
      await QuestController.assignQuestAtRegisteration({ userId, timezone, roleId })
      const permissions = await getUserPermissions(userId)
      delete result?.userId
      return responseHandler({
        response: res,
        result: {
          accessToken, 
          refreshToken, 
          verificationExpiry,
          permissions,
          userUUID
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  static async login(req, res, next) {
    try {
      const result = await UserService.login(req.body);
      if (result.isEmailVerified) {
        const permissions = await getUserPermissions(result?.userId)
        result['permissions'] = permissions
        delete result?.userId  
      }
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async adminLogin(req, res, next) {
    try {
      const result = await UserService.adminLogin(req.body);
      const permissions = await getUserPermissions(result?.userId)
      result['permissions'] = permissions
      delete result?.userId
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async verifyEmail(req, res, next) {
    try {
      logger.info('INSIDE VERIFY EMAIL QUERY PARAMS : ' + JSON.stringify(req.query))
      const result = await UserService.verifyEmail({
        email: req.query.email,
        code: req.query.code,
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async resendCode(req, res, next) {
    try {
      const result = await UserService.resendCode({
        email: req.query.email,
        code: req.query.code,
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async logout(req, res, next) {
    try {
      const result = await UserService.logout({
        user: req.headers.loggedUser,
        token: req.headers.token
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async getProfile(req, res, next) {
    try {
      const result = await UserService.getProfile(req.headers.loggedUser);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async updateProfile(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await UserService.updateProfile(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async updatePassword(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await UserService.updatePassword(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async forgetPassword(req, res, next) {
    try {
      const result = await UserService.forgetPassword(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async verifyForgetPasswordCode(req, res, next) {
    try {
      const result = await UserService.verifyForgetPasswordCode(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async resetPassword(req, res, next) {
    try {
      const result = await UserService.resetPassword(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async refreshToken(req, res, next) {
    try {
      const result = await UserService.refreshToken(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listFilterDropDownData(req, res, next) {
    try {
      const result = await UserService.listFilterDropDownData();
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async listConsoleUsers(req, res, next) {
    try {
      const result = await UserService.listConsoleUsers(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }
  

  static async exportConsoleVUsersCsv(req, res, next) {
    try {
        const users = await UserService.exportConsoleVUsersCsv(req.body);

        if (!users || users.length === 0) {
            throw new CustomError({
                message: errorMessages.RECORD_NOT_FOUND.message,
                code: 404
            });
        }

        const csv = parser.parse(users);

        // Set headers for file download
        res.setHeader('Content-Disposition', 'attachment; filename=console_users.csv');
        res.setHeader('Content-Type', 'text/csv');

        // Use responseHandler with CSV content type
        return responseHandler({
            response: res,
            result: csv,
            message: 'CSV exported successfully',
            contentType: 'text/csv'
        });

    } catch (error) {
        logger.error('Error exporting CSV:', error);
        return next(error);
    }
  }
  

  static async updateUser(req, res, next) {
    try {
      const result = await UserService.updateUser(
        req.body,
        req.headers.loggedUser,
      );
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async activeQuests(req, res, next) {
    try {
      const result = await UserService.activeQuests({
        user: req.headers.loggedUser,
      });
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async assignRewards(req, res, next) {
    try {
      req.body.userId = req.headers.loggedUser.id;
      req.body.role = req.headers.loggedUser.role_title;
      const result = await UserService.assignRewards(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async deleteUser(req, res, next) {
    try {
      const loggedUser = req.headers.loggedUser;
      const result = await UserService.deleteUser(loggedUser);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async userProgress(req, res, next) {
    try {
      const { headers, query } = req;
      const { loggedUser: user } = headers;

      const result = await UserService.userProgress({ ...query, user })
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async updateFcmToken(req, res, next) {
    try {
      req.body.loggedUser = req.headers.loggedUser;
      const result = await UserService.updateFcmToken(req.body);
      return responseHandler({
        response: res,
        result,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async userFreeTrial(req, res, next) {
    try {
      const user = req.headers.loggedUser;
      const result = await UserService.userFreeTrial(user)
      if(result.message === CONSTANTS.SUCCESS) {
        delete result.message
        return responseHandler({
          response: res,
          result,
        });
      }
      const failObj = {
        code: 400,
        message: result.message,
        response: res,
        result,
      }
      delete result.message
      return responseHandler(failObj);
    } catch (error) {
      return next(error);
    }
  }

}

module.exports = { UserController };
