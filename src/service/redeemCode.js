const errorMessages = require("../constant/error-messages");
const { UserDal } = require("../dal");
const { RedeemCodeDal } = require("../dal/redeemCode");
const CustomError = require("../utils/error");


class RedeemCodeService {

  static async getValidRedeemCodeUrl(params) {
    const { userId } = params;
    const validRedeem = await RedeemCodeDal.getValidRedeemCode(params);
    if(!validRedeem) throw new CustomError(errorMessages.REDEEM_CODE_INVALID)

    UserDal.updateById(userId, [{ column: 'redeem_code_id', value: validRedeem.id }])
    return `${validRedeem.url}${validRedeem.code}`;
  }
}

module.exports = { RedeemCodeService };