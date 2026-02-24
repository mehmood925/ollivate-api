const { iosPackages } = require('../src/data/text/mobilePackage');

const seedIosPackageIds = async (params) => {
  try {
    const { client } = params;

    await Promise.all(
        iosPackages.map(async (packageIos) => {
          try {
            const query = `UPDATE package SET ios_package_id = $1 WHERE plan_title = $2`;
            await client.query(query, [packageIos.ios_package_id, packageIos.plan_title]);
          } catch (error) {
            console.error(`Error seeding iOS package ID for ${packageIos.plan_title}:`, error);
          }
        })
      );
      
  } catch (error) {
    console.error('Seeder error:', error);
  }
};

module.exports = { seedIosPackageIds };
