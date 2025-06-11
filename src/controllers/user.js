const { UserService } = require('../service/user');
const { getUserPermissions } = require('../utils/authorization');
const { logger } = require('../utils/logger');
const { responseHandler } = require('../utils/response');
const { QuestController } = require('./quest');
const { Parser } = require('json2csv');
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
   static async exportConsoleVUsersCsv (req, res) {
   try {
    const users = await UserService.exportConsoleVUsersCsv(req.body);

    if (!users || users.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No users found matching the filters.'
      });
    }
    const csv = parser.parse(users);

    res.setHeader('Content-Disposition', 'attachment; filename=console_users.csv');
    res.setHeader('Content-Type', 'text/csv');
    return res.status(200).send(csv);

  } catch (err) {
    console.error('❌ Error exporting CSV:', err);
    return res.status(500).json({ success: false, message: 'CSV export failed' });
  }
  };
  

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
}

module.exports = { UserController };
