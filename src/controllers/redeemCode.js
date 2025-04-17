const { RedeemCodeService } = require('../service/redeemCode');
const { responseHandler } = require('../utils/response');

class RedeemCodeController {
  static async validateRedeemCode(req, res, next) {
    try {
        const { params, headers } = req;
        const { loggedUser } = headers;
        const result = { redeemUrl: await RedeemCodeService.getValidRedeemCodeUrl({ ...params, userId: loggedUser.id }) };

        return responseHandler({
            response: res,
            result,
        });
    } catch (error) {
        return next(error);
    }
  }
}

module.exports = { RedeemCodeController };