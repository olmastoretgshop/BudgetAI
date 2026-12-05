import { route, ok } from './router';
import * as Learn from './learn';
import * as L from '@/lib/learn';
import { asLang } from './messages';
import * as v from './validate';

/**
 * Stage I routes: lessons, quiz answers, glossary, help, tips, guides, "What's new", the money check-up,
 * learn and earn for children, and the official Islamic figures (owner only).
 */
const lg = (u: { lang: string }) => asLang(u.lang) as L.Lang;

route('GET', '/learn', 'member', async ({ auth }) => ok({ learn: await Learn.overview(auth.user) }));
route('GET', '/learn/lessons/:key', 'member', async ({ auth, params }) => ok({ lesson: await Learn.lessonFor(auth.user, params.key) }));
route('POST', '/learn/lessons/:key/answers', 'member', async ({ auth, params, body }) => ok(await Learn.submitAnswers(auth, params.key, body)));
route('GET', '/learn/glossary', 'member', async ({ auth }) => ok({ glossary: L.glossary(lg(auth.user)) }));
route('GET', '/learn/help/:screen', 'member', async ({ auth, params }) => ok({ help: L.help(params.screen, lg(auth.user)) }));
route('PATCH', '/learn/prefs', 'member', async ({ auth, body }) => ok({ learn: Learn.learnProfile({ ...auth.user, learn: await Learn.setPrefs(auth, body) }) }));
route('POST', '/learn/tip/dismiss', 'member', async ({ auth }) => {
  await Learn.dismissTip(auth);
  return ok();
});
route('POST', '/learn/guides/:key', 'member', async ({ auth, params }) => ok({ learn: Learn.learnProfile({ ...auth.user, learn: await Learn.guideSeen(auth, params.key) }) }));
route('GET', '/learn/news', 'member', async ({ auth }) => ok({ news: Learn.newsFor(auth.user) }));
route('POST', '/learn/news/seen', 'member', async ({ auth }) => {
  await Learn.newsSeen(auth);
  return ok();
});
route('GET', '/learn/checkup', 'member', async ({ auth }) => ok({ questions: L.checkupQuestions(lg(auth.user)) }));
route('POST', '/learn/checkup', 'member', async ({ auth, body }) => ok({ result: await Learn.saveCheckup(auth, body) }));

// Learn and earn (family): a parent's reward for a child's lesson.
route('GET', '/circles/:id/learn', 'member', async ({ auth, params }) => ok(await Learn.circleLearn(auth, v.id(params.id))));
route('POST', '/circles/:id/learn', 'member', async ({ auth, params, body }) => ok({ reward: await Learn.createReward(auth, v.id(params.id), body) }));
route('DELETE', '/circles/:id/learn/:rid', 'member', async ({ auth, params }) => ok(await Learn.cancelReward(auth, v.id(params.id), v.id(params.rid, 'rid'))));

// The Muslim Board of Uzbekistan's figures for the year (the owner types them from the announcement).
route('GET', '/islamic/official', 'member', async () => ok({ official: await Learn.officialFigures() }));
route('PUT', '/owner/islamic-official', 'owner', async (ctx) => {
  const f = await Learn.setOfficialFigures(ctx.body);
  return ok({ official: f });
});
