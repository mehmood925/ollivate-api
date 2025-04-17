const { CONSTANTS } = require('../../constant/constant');

const offerCodes = [
    {
        subscription_title: CONSTANTS.SUBSCRIPTION_TYPE.OLLI_SUPER,
        code: 'CODE',
        discount: 9.99,
        url: 'https://apps.apple.com/redeem?ctx=offercodes&id=6740267864&code=',
        type: CONSTANTS.OFFER_CODE_TYPE.REDEEM,
        ios_max_redemptions: 26500,
        ios_valid_from: '2025-04-17T00:00:00.000Z',
        ios_valid_until: '2025-04-19T23:59:59.999Z',
        is_active_for_ios: true,
        ios_only: true
    }
]

module.exports = offerCodes;