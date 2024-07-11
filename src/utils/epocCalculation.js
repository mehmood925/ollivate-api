class EpocCalculation {
  static calculateFutureEpoch(daysToAdd) {
    const futureTime = Date.now() + daysToAdd * 24 * 60 * 60 * 1000;
    return futureTime;
  }
}
module.exports = { EpocCalculation };
