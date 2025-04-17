const { CONSTANTS } = require('../../constant/constant');

const redeemCodes = [
    {
        subscription_title: CONSTANTS.SUBSCRIPTION_TYPE.OLLI_SUPER,
        platform: CONSTANTS.IOS,
        code: 'CODE',
        discount: 9.99,
        url: 'https://apps.apple.com/redeem?ctx=offercodes&id=6740267864&code=',
        valid_from: '2025-04-17T00:00:00.000Z',
        valid_until: '2025-04-19T23:59:59.999Z'
    }
]

module.exports = redeemCodes;