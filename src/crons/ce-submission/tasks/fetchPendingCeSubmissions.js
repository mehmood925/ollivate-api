const { UserDal, CrnaUserTagDal } = require("../../../dal");
async function getCeSubmissionsData() {
    const midnightUsersIds = await UserDal.fetchUsersForCeSubmissions();
    const submissions = await CrnaUserTagDal.getPendingCESubmissions(midnightUsersIds);
    return submissions.reduce((acc, row) => {
        acc[row.user_id] = acc[row.user_id] || [];
        acc[row.user_id].push(row);
        return acc;
    }, {});
}

module.exports = getCeSubmissionsData