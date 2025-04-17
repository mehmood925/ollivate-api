const errorMessages = require("../constant/error-messages");
const { UserDal } = require("../dal");
const { OfferCodeDal } = require("../dal/offerCode");
const CustomError = require("../utils/error");


class OfferCodeService {

  static async validateOfferCode(params) {
    const { userId } = params;
    const validOfferCode = await OfferCodeDal.validateOfferCode(params);
    if(!validOfferCode) throw new CustomError(errorMessages.OFFER_CODE_INVALID)
    
    // UserDal.updateById(userId, [{ column: 'redeem_code_id', value: validOfferCode.id }])
    return validOfferCode;
  }
}

module.exports = { OfferCodeService };