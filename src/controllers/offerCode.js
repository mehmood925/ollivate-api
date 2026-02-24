const { CONSTANTS } = require('../constant/constant');
const { OfferCodeService } = require('../service/offerCode');
const { responseHandler } = require('../utils/response');

class OfferCodeController {
  static async validateOfferCode(req, res, next) {
    try {
        const { params, headers } = req;
        const { loggedUser } = headers;
        const result = {};
        if(params.platform !== CONSTANTS.IN_APP_PURCHASE_PLATFORMS.STRIPE){
          const offerCode = await OfferCodeService.validateOfferCode({ ...params, userId: loggedUser.id })
          if(params.platform === CONSTANTS.IOS){
            result['redeemUrl'] = `${offerCode.url}${offerCode.code}`
          }
        }
        
        else {
          const offerCodeStripe = await OfferCodeService.validateStripeOfferCode({ ...params, userId: loggedUser.id});
          result['response'] = offerCodeStripe;
        }
        
       
        return responseHandler({
            response: res,
            result,
        });
    } catch (error) {
        return next(error);
    }
  }
}

module.exports = { OfferCodeController };