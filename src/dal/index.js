const { AccountsDal } = require('./account');
const { UserDal } = require('./user');
const { CompanyDal } = require('./company');
const { ResetPasswordTokensDal } = require('./resetPasswordTokens');

module.exports = {
  AccountsDal,
  UserDal,
  CompanyDal,
  ResetPasswordTokensDal,
};
