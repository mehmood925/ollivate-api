const router = require('../userResponse');

describe('route/userResponse', () => {
  it('should have expected /saveUserResponse route', async () => {
    const path = '/saveUserResponse';
    const result = router.stack.find((s) => s.route.path === path);
    expect(result).not.toBeUndefined();
    expect(result.route.path).toEqual(path);
    expect(result.route.methods).toEqual({ post: true });
  });

});
