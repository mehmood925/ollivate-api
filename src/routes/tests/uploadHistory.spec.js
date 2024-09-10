const router = require('../uploadHistory');

describe('route/uploadHistory', () => {
  it('should have expected /fetchFileProgress route', async () => {
    const path = '/fetchFileProgress';
    const result = router.stack.find((s) => s.route.path === path);
    expect(result).not.toBeUndefined();
    expect(result.route.path).toEqual(path);
    expect(result.route.methods).toEqual({ get: true });
  });

});
