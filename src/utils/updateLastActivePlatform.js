const { CONSTANTS } = require('../constant/constant');
const { UserDal } = require('../dal');
async function updateLastActivePlatform(req) {
  try {
    const platform = req.header('x-platform');
    const user = req.headers.loggedUser;
    if (platform && CONSTANTS.VALID_PLATFORMS.includes(platform) && user && user.id) {
      if (user.last_active_platform !== platform) {
        await UserDal.updateById(user.id, [
          { column: 'last_active_platform', value: platform }
        ]);
      }
    }
  } catch (err) {
    console.error('Failed to update last_active_platform:', err);
  }
}

module.exports = updateLastActivePlatform; 