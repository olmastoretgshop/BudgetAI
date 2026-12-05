import { route, ok } from './router';
import * as Fx from './features';

/** Owner panel → Features (switch parts of Puldon off for everyone, give them back to chosen people / testers). */
route('GET', '/owner/features', 'owner', async () => ok(await Fx.featuresOverview()));
route('PUT', '/owner/features/:key', 'owner', async (ctx) => {
  const r = await Fx.setEveryone(ctx.params.key, ctx.body.everyone);
  return ok(r);
});
route('POST', '/owner/features/:key/people', 'owner', async (ctx) => {
  const r = await Fx.setPersonFeature(ctx.params.key, ctx.body.userId, ctx.body.on);
  return ok(r);
});
route('POST', '/owner/testers', 'owner', async (ctx) => {
  const r = await Fx.setTester(ctx.body.userId, ctx.body.on);
  return ok(r);
});
