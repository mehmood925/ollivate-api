const { OfferCodeService } = require('../service/offerCode');
const { responseHandler } = require('../utils/response');

class OfferCodeController {
  static async validateOfferCode(req, res, next) {
    try {
        const { params, headers } = req;
        const { loggedUser } = headers;
        const result = { redeemUrl: await OfferCodeService.validateOfferCode({ ...params, userId: loggedUser.id }) };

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