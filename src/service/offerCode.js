const errorMessages = require("../constant/error-messages");
const { OfferCodeDal } = require("../dal/offerCode");
const { UserOfferCodeDal } = require("../dal/userOfferCode");
const CustomError = require("../utils/error");


class OfferCodeService {

  static async validateOfferCode(params) {
    const { userId } = params;
    const validOfferCode = await OfferCodeDal.validateOfferCode(params);
    if(!validOfferCode) throw new CustomError(errorMessages.OFFER_CODE_INVALID)

    const offerCodeReachedLimit = await OfferCodeDal.offerCodeReachedLimit(params);
    if(offerCodeReachedLimit) throw new CustomError(errorMessages.OFFER_CODE_REACHED_LIMIT)
    
    const offerCodeAlreadyUsed = await UserOfferCodeDal.getByFilter({ user_id: userId, offer_code_id: validOfferCode.id });
    if(offerCodeAlreadyUsed) throw new CustomError(errorMessages.OFFER_CODE_ALREADY_AVAILED)
    
    UserOfferCodeDal.create({ user_id: userId, offer_code_id: validOfferCode.id })
    OfferCodeDal.incrementRedemptionCount(params)
    return validOfferCode;
  }
}

module.exports = { OfferCodeService };