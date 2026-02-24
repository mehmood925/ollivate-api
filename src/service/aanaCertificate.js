const errorMessages = require("../constant/error-messages");
const { AanaCertificateDal } = require("../dal/aanaCertificate");

class AanaCertificateService {
  static async saveCertificate(params) {
    return AanaCertificateDal.create(params)
  }

  static async getCertificate(params) {
    return AanaCertificateDal.getByFilter(params)
  }
}

module.exports = { AanaCertificateService };
