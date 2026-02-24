const router = require('../leaderboard');

describe('route/leaderboard', () => {
  it('should have expected /leaderboardStandings route', async () => {
    const path = '/leaderboardStandings';
    const result = router.stack.find((s) => s.route.path === path);
    expect(result).not.toBeUndefined();
    expect(result.route.path).toEqual(path);
    expect(result.route.methods).toEqual({ get: true });
  });

});
