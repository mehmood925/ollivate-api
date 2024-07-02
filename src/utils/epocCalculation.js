class EpocCalculation {
  static calculateFutureEpoch(daysToAdd) {
    const futureTime = Date.now() + daysToAdd * 24 * 60 * 60 * 1000;
    return Math.floor(futureTime / 1000);
  }
}
module.exports = { EpocCalculation };
