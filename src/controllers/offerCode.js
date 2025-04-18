const { CONSTANTS } = require('../constant/constant');
const { OfferCodeService } = require('../service/offerCode');
const { responseHandler } = require('../utils/response');

class OfferCodeController {
  static async validateOfferCode(req, res, next) {
    try {
        const { params, headers } = req;
        const { loggedUser } = headers;
        const result = {};
        const offerCode = await OfferCodeService.validateOfferCode({ ...params, userId: loggedUser.id })
        if(params.platform === CONSTANTS.IOS){
          result['redeemUrl'] = `${offerCode.url}${offerCode.code}`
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