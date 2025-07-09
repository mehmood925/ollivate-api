const { CONSTANTS } = require('../../constant/constant');

const offerCodes = [
    {
        subscription_title: CONSTANTS.SUBSCRIPTION_TYPE.OLLI_SUPER,
        code: 'MYAMONTH',
        discount: 10,
        url: 'https://apps.apple.com/redeem?ctx=offercodes&id=6740267864&code=',
        type: CONSTANTS.OFFER_CODE_TYPE.REDEEM,
        ios_max_redemptions: 25000,
        ios_valid_from: '2025-04-23T00:00:00.000Z',
        ios_valid_until: '2025-07-25T23:59:59.999Z',
        is_active_for_ios: true,
        ios_only: true,
        ios_offer_identifier: '10PerOffMonthly'
    },
    {
        subscription_title: CONSTANTS.SUBSCRIPTION_TYPE.OLLI_SUPER_SAVER,
        code: 'MYAYEAR',
        discount: 10,
        url: 'https://apps.apple.com/redeem?ctx=offercodes&id=6740267864&code=',
        type: CONSTANTS.OFFER_CODE_TYPE.REDEEM,
        ios_max_redemptions: 25000,
        ios_valid_from: '2025-04-23T00:00:00.000Z',
        ios_valid_until: '2025-07-25T23:59:59.999Z',
        is_active_for_ios: true,
        ios_only: true,
        ios_offer_identifier: '10PerOffYearProd'
    },
    {
        subscription_title: CONSTANTS.SUBSCRIPTION_TYPE.OLLI_SUPER_SAVER,
        code: 'EDUYEAR',
        discount: 20,
        url: 'https://apps.apple.com/redeem?ctx=offercodes&id=6740267864&code=CODE',
        type: CONSTANTS.OFFER_CODE_TYPE.REDEEM,
        ios_max_redemptions: 5000,
        ios_valid_from: '2025-05-21T00:00:00.000Z',
        ios_valid_until: '2025-08-03T23:59:59.999Z',
        is_active_for_ios: true,
        ios_only: true,
        ios_offer_identifier: 'EDUYEAR'
    },
    {
        subscription_title: CONSTANTS.SUBSCRIPTION_TYPE.OLLI_SUPER,
        code: 'OLLIMONTH',
        discount: 20,
        url: 'https://apps.apple.com/redeem?ctx=offercodes&id=6740267864&code=',
        type: CONSTANTS.OFFER_CODE_TYPE.REDEEM,
        ios_max_redemptions: 25000,
        is_active_for_ios: true,
        ios_only: true,
        ios_offer_identifier: '10PerOffMonthly'
    },
    {
        subscription_title: CONSTANTS.SUBSCRIPTION_TYPE.OLLI_SUPER,
        code: 'OLLIYEAR',
        discount: 20,
        url: 'https://apps.apple.com/redeem?ctx=offercodes&id=6740267864&code=',
        type: CONSTANTS.OFFER_CODE_TYPE.REDEEM,
        ios_max_redemptions: 25000,
        is_active_for_ios: true,
        ios_only: true,
        ios_offer_identifier: 'EDUYEAR'
    }

]

module.exports = offerCodes;