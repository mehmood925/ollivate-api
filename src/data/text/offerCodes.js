const { CONSTANTS } = require('../../constant/constant');

const offerCodes = [
    {
        subscription_title: CONSTANTS.SUBSCRIPTION_TYPE.OLLI_SUPER,
        code: 'MYAMONTH',
        discount: 10,
        url: 'https://apps.apple.com/redeem?ctx=offercodes&id=6740267864&code=',
        type: CONSTANTS.OFFER_CODE_TYPE.REDEEM,
        ios_max_redemptions: 500,
        ios_valid_from: '2025-04-18T00:00:00.000Z',
        is_active_for_ios: true,
        ios_only: true,
        ios_offer_identifier: '10PerOffMonth'
    },
    {
        subscription_title: CONSTANTS.SUBSCRIPTION_TYPE.OLLI_SUPER_SAVER,
        code: 'MYAYEAR',
        discount: 10,
        url: 'https://apps.apple.com/redeem?ctx=offercodes&id=6740267864&code=',
        type: CONSTANTS.OFFER_CODE_TYPE.REDEEM,
        ios_max_redemptions: 500,
        ios_valid_from: '2025-04-18T00:00:00.000Z',
        is_active_for_ios: true,
        ios_only: true,
        ios_offer_identifier: '10PerOff'
    },
    {
        subscription_title: CONSTANTS.SUBSCRIPTION_TYPE.OLLI_SUPER_TEST,
        code: 'MYA30RSMONTH',
        discount: 100,
        url: 'https://apps.apple.com/redeem?ctx=offercodes&id=6740267864&code=',
        type: CONSTANTS.OFFER_CODE_TYPE.REDEEM,
        ios_max_redemptions: 500,
        ios_valid_from: '2025-04-18T00:00:00.000Z',
        is_active_for_ios: true,
        ios_only: true,
        ios_offer_identifier: '30RsOnly'
    },
    {
        subscription_title: CONSTANTS.SUBSCRIPTION_TYPE.OLLI_SUPER_SAVER_TEST,
        code: 'MYA50RSYEAR',
        discount: 100,
        url: 'https://apps.apple.com/redeem?ctx=offercodes&id=6740267864&code=',
        type: CONSTANTS.OFFER_CODE_TYPE.REDEEM,
        ios_max_redemptions: 500,
        ios_valid_from: '2025-04-18T00:00:00.000Z',
        is_active_for_ios: true,
        ios_only: true,
        ios_offer_identifier: '50RsOnly'
    }
]

module.exports = offerCodes;