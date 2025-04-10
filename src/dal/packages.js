const pool = require('../utils/database');
class PackagesDal {
  static async listPackagesWithUser({ user_id }) {
    const { id } = user_id;
    const packagesQuery = `
      SELECT * FROM public.package 
      ORDER BY package_order ASC;`;

    const userPackageQuery = `
      SELECT id, package_id, user_credit, subscription_buying_platform 
      FROM public."user" 
      WHERE id = $1;
    `;

    const packagesResult = pool.query(packagesQuery);
    const userPackagesResult = pool.query(userPackageQuery, [id]);
    const [packages, userPackage] = await Promise.all([
      packagesResult,
      userPackagesResult,
    ]);

    return {
      packages: packages.rows,
      userPackage: userPackage.rows,
    };
  }

  static async getPackageByPriceId(price_id) {
    const packageQuery = `
      SELECT * FROM public.package 
      WHERE stripe_price_id = $1;
    `;

    const { rows } = await pool.query(packageQuery, [price_id]);
    return rows[0] || null;
  }

  static async getPackageByProductId(product_id) {
    const packageQuery = `
      SELECT * FROM public.package 
      WHERE ios_package_id = $1;
    `;

    const { rows } = await pool.query(packageQuery, [product_id]);
    return rows[0] || null;
  }
  static async getUserCredits(user_id){
    const userPackageQuery = `
      SELECT id, package_id, user_credit, subscription_buying_platform 
      FROM public."user" 
      WHERE id = $1;
    `;
    const { rows } = await pool.query(userPackageQuery, [user_id]);
    return rows[0] || null;
  }
}

module.exports = { PackagesDal };
