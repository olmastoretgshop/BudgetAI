import { route, ok } from './router';
import * as Chat from './chat';
import * as Fb from './feedback';
import { APP_VERSION } from './status';
import { botUsername } from './telegram';
import * as v from './validate';

/** Change 20: the group chat, About Puldon and feedback to the owner. */
const cid = (p: Record<string, string>) => v.id(p.id, 'id');
const num = (s: string | null) => (s && /^\d{1,12}$/.test(s) ? Number(s) : undefined);

// ── the group chat ──
route('GET', '/circles/:id/chat', 'member', async ({ auth, params, url }) =>
  ok(await Chat.listMessages(auth, cid(params), { after: num(url.searchParams.get('after')), before: num(url.searchParams.get('before')) })),
);
route('POST', '/circles/:id/chat', 'member', async ({ auth, params, body }) => ok({ message: await Chat.sendMessage(auth, cid(params), body) }));
route('PATCH', '/circles/:id/chat/:mid', 'member', async ({ auth, params, body }) => ok({ message: await Chat.editMessage(auth, cid(params), v.id(params.mid, 'mid'), body) }));
route('DELETE', '/circles/:id/chat/:mid', 'member', async ({ auth, params }) => ok(await Chat.deleteMessage(auth, cid(params), v.id(params.mid, 'mid'))));
route('POST', '/circles/:id/chat-read', 'member', async ({ auth, params, body }) => ok(await Chat.markRead(auth, cid(params), body)));
route('PATCH', '/circles/:id/chat-mute', 'member', async ({ auth, params, body }) => ok(await Chat.setMuted(auth, cid(params), body)));

// ── About and feedback ──
route('GET', '/about', 'user', async ({ auth }) => ok({ version: APP_VERSION, commit: (process.env.VERCEL_GIT_COMMIT_SHA ?? '').slice(0, 7) || null, bot: botUsername(), feedback: await Fb.myFeedback(auth.userId) }));
route('POST', '/feedback', 'user', async ({ auth, body }) => {
  const f = await Fb.submitFeedback(auth.user, body, 'app');
  return ok({ feedback: { id: f.id } });
});
route('GET', '/owner/feedback', 'owner', async ({ url }) => ok(await Fb.listFeedback(url.searchParams.get('status') === 'all' ? 'all' : 'new')));
route('PATCH', '/owner/feedback/:id', 'owner', async ({ params, body }) => ok({ feedback: await Fb.setFeedbackStatus(v.id(params.id, 'id'), v.oneOf(body.status, ['new', 'seen', 'done'] as const, 'status')) }));
route('POST', '/owner/feedback/:id/reply', 'owner', async (ctx) => {
  const r = await Fb.replyFeedback(ctx.auth, v.id(ctx.params.id, 'id'), ctx.body.reply);
  return ok(r);
});
