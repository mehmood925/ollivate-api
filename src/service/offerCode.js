const errorMessages = require("../constant/error-messages");
const { UserDal } = require("../dal");
const { OfferCodeDal } = require("../dal/offerCode");
const CustomError = require("../utils/error");


class OfferCodeService {

  static async validateOfferCode(params) {
    const { userId } = params;
    const validRedeem = await OfferCodeDal.validateOfferCode(params);
    if(!validRedeem) throw new CustomError(errorMessages.REDEEM_CODE_INVALID)

    UserDal.updateById(userId, [{ column: 'redeem_code_id', value: validRedeem.id }])
    return `${validRedeem.url}${validRedeem.code}`;
  }
}

module.exports = { OfferCodeService };