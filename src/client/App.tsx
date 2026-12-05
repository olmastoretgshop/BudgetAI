'use client';

import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ApiError, get, post, savedToken, setToken, setUnauthorizedHandler } from './api';
import { errorText, translator, type TKey } from './i18n';
import { Icon } from './icons';
import { AppContext, useApp, type AppCtx, type AppData, type ConfirmOptions, type Screen, type ToastOptions } from './store';
import { biometricAvailable, biometricUnlock, haptic, initTelegram, webAppUserId, onThemeChanged, paintChrome, releaseAllMainButtons, setBackButton, telegramLang, telegramScheme } from './telegram';
import type { Lang, Me } from './types';
import { Button, Spinner } from './ui';
import { Home } from './screens/Home';
import { History } from './screens/History';
import { AnalyticsScreen } from './screens/Analytics';
import { PlanScreen } from './screens/Plan';
import { AddOperation } from './screens/AddOperation';
import { Settings } from './screens/Settings';
import { AccountsScreen, AccountEdit } from './screens/Accounts';
import { CategoriesScreen, CategoryEdit } from './screens/Categories';
import { TemplatesScreen, TemplateEdit } from './screens/Templates';
import { InviteScreen } from './screens/Invite';
import { OwnerPanel } from './screens/Owner';
import { BudgetEdit, DebtEdit, GoalEdit, RecurringEdit } from './screens/PlanForms';
import { DeleteAccount } from './screens/DeleteAccount';
import { RatesScreen } from './screens/Rates';
import { IslamicScreen } from './screens/Islamic';
import { InsightsScreen } from './screens/Insights';
import { CircleScreen, JoinCircleScreen, type InvitePreview } from './screens/Together';
import { FundEntryScreen } from './screens/GroupIslamic';
import { ChallengeNew, CircleNew, CircleSettings, EventNew, EventView, GapNew, MemberScreen, SettleForm, SplitEdit, type SplitPrefill } from './screens/TogetherForms';
import { FamAccountNew, FamBudgetEdit, FamGoal, FamOpEdit, FamTopUp, GiftEdit, PocketScreen } from './screens/Family';
import { ImportScreen } from './screens/Import';
import { EditHome } from './screens/Widgets';
import { CheckupScreen, CourseScreen, GlossaryScreen, HelpScreen, LearnScreen, LessonScreen, NewsScreen } from './screens/Learn';
import { CalcScreen } from './screens/Calculators';
import { EnvelopeEdit, EnvelopeMoney, EnvelopesScreen, KakeiboScreen, MethodScreen, PayFirstScreen, RatioScreen } from './screens/Budgeting';
import { BigCostEdit, BigCostsScreen, ChallengesScreen, DebtPlanScreen, PersonalChallengeNew, WishEdit, WishesScreen } from './screens/Tools';
import { LoanEdit, LoanLetter, LoanPay, LoanSchedule, LoanScreen, LoansScreen } from './screens/Loans';
import { DepositEdit, DepositScreen, DepositsScreen, GoldEdit, GoldScreen, InflationScreen, ValuableEdit, WealthScreen } from './screens/Wealth';
import { CalendarScreen, MeterEdit, MeterScreen, PayDaysScreen, ReviewScreen, SubscriptionsScreen, UtilitiesScreen } from './screens/Household';
import { AboutScreen, FeedbackScreen } from './screens/About';
import { EarlyRibbon, FeatureAdminScreen, HiddenScreen, PersonEarlyScreen, TestersScreen } from './screens/Features';
import { SCREEN_FEATURE, type FeatureKey } from '@/lib/features';
import { Join, Blocked, Outside, Onboarding } from './screens/Gate';

const BG = { light: '#F5F6F8', dark: '#0E1014' };
const RISHTON_BG = { light: '#F6EFE0', dark: '#0B1D38' };

function langOf(code: string | undefined | null): Lang {
  const c = (code ?? '').slice(0, 2);
  return c === 'ru' || c === 'en' || c === 'uz' ? c : c === 'be' || c === 'uk' || c === 'kk' ? 'ru' : 'uz';
}

type Phase = { kind: 'loading' } | { kind: 'outside' } | { kind: 'error'; code: string } | { kind: 'ready' };

export function App() {
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [me, setMeState] = useState<Me | null>(null);
  const [data, setData] = useState<AppData | null>(null);
  const [version, setVersion] = useState(0);
  const [tab, setTabState] = useState('home');
  const [stack, setStack] = useState<Screen[]>([]);
  const [toastState, setToastState] = useState<{ text: string; opts?: ToastOptions; id: number } | null>(null);
  const [confirmState, setConfirmState] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const [locked, setLocked] = useState(false);
  const [scheme, setScheme] = useState<'light' | 'dark'>('light');
  const keySeq = useRef(1);
  const startParam = useRef<string | null>(null);
  // Opened from a family / friends link: what to show once the app is ready (join card, or the group).
  const circleInvite = useRef<InvitePreview | null>(null);
  const launched = useRef(false);
  const initDataRef = useRef('');

  const lang: Lang = me?.lang ?? langOf(telegramLang() ?? (typeof navigator !== 'undefined' ? navigator.language : 'uz'));
  const t = useMemo(() => translator(lang), [lang]);

  // ── Theme: the person's choice, or Telegram's own, or the phone's.
  useEffect(() => {
    const compute = () => {
      const pref = me?.theme ?? 'auto';
      const sys = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      setScheme(pref === 'auto' ? (telegramScheme() ?? sys) : pref);
    };
    compute();
    const off = onThemeChanged(compute);
    const mq = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-color-scheme: dark)') : null;
    mq?.addEventListener?.('change', compute);
    return () => {
      off();
      mq?.removeEventListener?.('change', compute);
    };
  }, [me?.theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = scheme;
    root.lang = lang;
    if (me?.accent) root.style.setProperty('--accent', me.accent);
    else root.style.removeProperty('--accent');
    // The Rishton theme (an invite reward): its own background, so Telegram's header matches it too.
    if (me?.skin === 'rishton') root.dataset.skin = 'rishton';
    else delete root.dataset.skin;
    paintChrome(me?.skin === 'rishton' ? RISHTON_BG[scheme] : BG[scheme]);
  }, [scheme, lang, me?.accent, me?.skin]);

  const setMe = useCallback((m: Me) => setMeState(m), []);

  const reloadData = useCallback(async () => {
    const r = await get<AppData>('/bootstrap');
    setData({ accounts: r.accounts, categories: r.categories, templates: r.templates, rates: r.rates ?? { day: null, table: {}, source: 'cbu', fallback: [] } });
  }, []);

  const refreshMe = useCallback(async () => {
    const r = await get<{ me: Me }>('/me');
    setMeState(r.me);
  }, []);

  // ── Start: Telegram login.
  const boot = useCallback(async () => {
    setPhase({ kind: 'loading' });
    releaseAllMainButtons();
    const { initData, startParam: sp } = initTelegram();
    startParam.current = sp;
    initDataRef.current = initData;
    if (!initData) {
      setPhase({ kind: 'outside' });
      return;
    }
    try {
      const r = await post<{ token: string; me: Me; invite: string | null; circleInvite: InvitePreview | null }>('/auth/telegram', { initData, startParam: sp });
      circleInvite.current = r.circleInvite ?? null;
      setToken(r.token);
      setMeState(r.me);
      if (r.me.status === 'active') await reloadData();
      if (r.me.lockEnabled && (await biometricAvailable())) setLocked(true);
      setPhase({ kind: 'ready' });
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'network';
      // A saved session still works if Telegram's data was too old (e.g. the app stayed open overnight).
      // Only for Telegram data that is merely OLD (the app stayed open overnight), never for a bad signature,
      // and only if the saved session belongs to the same Telegram person.
      const saved = savedToken();
      const tgId = webAppUserId();
      if (code === 'init_data_expired' && saved && tgId) {
        setToken(saved);
        try {
          const r = await get<{ me: Me }>('/me');
          if (r.me.telegramId !== tgId) throw new Error('other person');
          setMeState(r.me);
          if (r.me.status === 'active') await reloadData();
          if (r.me.lockEnabled && (await biometricAvailable())) setLocked(true);
          setPhase({ kind: 'ready' });
          return;
        } catch {
          setToken(null);
        }
      }
      setPhase({ kind: 'error', code });
    }
  }, [reloadData, refreshMe]);

  useEffect(() => {
    boot();
  }, [boot]);

  useEffect(() => {
    setUnauthorizedHandler(() => setPhase({ kind: 'error', code: 'unauthorized' }));
  }, []);

  // ── Navigation with Telegram's Back button (sheets and screens are closed by Back too).
  const push = useCallback((name: string, params?: Record<string, unknown>) => {
    haptic.tap();
    setStack((s) => [...s, { name, params, key: keySeq.current++ }]);
  }, []);
  const pop = useCallback(() => setStack((s) => s.slice(0, -1)), []);
  const resetTo = useCallback((tb: string) => {
    setStack([]);
    setTabState(tb);
  }, []);
  const setTab = useCallback((tb: string) => {
    haptic.select();
    setTabState(tb);
  }, []);

  useEffect(() => {
    if (confirmState) {
      setBackButton(() => {
        confirmState.resolve(false);
        setConfirmState(null);
      });
    } else setBackButton(stack.length ? pop : null);
  }, [stack.length, pop, confirmState]);

  const toast = useCallback((text: string, opts?: ToastOptions) => {
    if (opts?.error) haptic.error();
    else haptic.success();
    setToastState({ text, opts, id: Date.now() });
  }, []);
  useEffect(() => {
    if (!toastState) return;
    const id = setTimeout(() => setToastState(null), toastState.opts?.action ? 5000 : 3000);
    return () => clearTimeout(id);
  }, [toastState]);

  const confirm = useCallback((opts: ConfirmOptions) => new Promise<boolean>((resolve) => setConfirmState({ ...opts, resolve })), []);

  const fail = useCallback(
    (err: unknown) => {
      const e = err instanceof ApiError ? err : new ApiError(0, 'network');
      toast(errorText(t, e.code, e.extra), { error: true });
    },
    [t, toast],
  );

  const bump = useCallback(() => setVersion((v) => v + 1), []);

  const ctx: AppCtx = { me, setMe, refreshMe, lang, t, data, reloadData, version, bump, tab, setTab, stack, push, pop, resetTo, toast, confirm, fail };

  let body: ReactNode;
  if (phase.kind === 'loading') body = <Spinner />;
  else if (phase.kind === 'outside') body = <Outside />;
  else if (phase.kind === 'error')
    body = (
      <div className="gate">
        <div className="gate-icon">
          <Icon name="alert" size={28} />
        </div>
        <p className="gate-text">{phase.code === 'not_configured' ? t('boot_not_configured') : phase.code === 'unauthorized' ? t('err_unauthorized') : t('boot_failed')}</p>
        <Button onClick={boot}>{t('retry')}</Button>
      </div>
    );
  else if (!me) body = <Spinner />;
  else if (locked) body = <LockScreen onUnlock={() => setLocked(false)} />;
  else if (me.status === 'blocked') body = <Blocked />;
  else if (me.status !== 'active') body = <Join
        startParam={startParam.current}
        circleInvite={circleInvite.current}
        onJoined={async (circleId?: number) => {
          // Joined through a group link: open that group next, not the join card again.
          circleInvite.current = null;
          if (circleId) startParam.current = `g_${circleId}`;
          await refreshMe();
          await reloadData();
        }}
      />;
  else if (!me.onboarded) body = <Onboarding />;
  else body = <Main />;

  // Opened from a link: a group invite (join card) or a bot button "open the group" (g_<id>). Once, when ready.
  useEffect(() => {
    if (launched.current || phase.kind !== 'ready' || !me || me.status !== 'active' || !me.onboarded || locked) return;
    launched.current = true;
    const inv = circleInvite.current;
    circleInvite.current = null;
    if (inv) push('circle-join', { invite: inv });
    else if (startParam.current === 'isl') push('islamic');
    else if (startParam.current === 'rewards') push('invite');
    else if (startParam.current === 'kakeibo' || startParam.current === 'kakeibo_end') push('kakeibo');
    else if (startParam.current === 'bigcosts') push('bigcosts');
    else if (startParam.current === 'learn') push('learn');
    else if (startParam.current === 'utilities') push('utilities');
    else if (startParam.current === 'review') push('review');
    else if (startParam.current === 'year') push('review', { year: true });
    else if (startParam.current === 'loans') push('loans');
    else if (startParam.current?.startsWith('lesson_')) push('lesson', { key: startParam.current.slice(7) });
    else if (startParam.current?.startsWith('gc_')) {
      const id = Number(startParam.current.slice(3));
      if (id > 0) push('circle', { id, tab: 'chat' });
    } else if (startParam.current?.startsWith('g_')) {
      const id = Number(startParam.current.slice(2));
      if (id > 0) push('circle', { id });
    }
    // "What's new" once after an update (people who used Puldon before it came out).
    if (me.learn?.news) push('news');
  }, [phase.kind, me, locked, push]);

  return (
    <AppContext.Provider value={ctx}>
      <ErrorBoundary t={t}>
        <div className="app">
          {body}
        </div>
      </ErrorBoundary>
      {toastState && (
        <div className={`toast${toastState.opts?.error ? ' is-error' : ''}`} role="status" aria-live="polite" key={toastState.id}>
          <Icon name={toastState.opts?.error ? 'alert' : 'check'} size={18} />
          <span>{toastState.text}</span>
          {toastState.opts?.action && (
            <button
              type="button"
              onClick={() => {
                toastState.opts?.action?.onClick();
                setToastState(null);
              }}
            >
              {toastState.opts.action.label}
            </button>
          )}
        </div>
      )}
      {confirmState && (
        <div className="dialog-backdrop" role="presentation">
          <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-text">
            <p id="dlg-text">{confirmState.text}</p>
            <div className="dialog-actions">
              <Button
                kind="secondary"
                onClick={() => {
                  confirmState.resolve(false);
                  setConfirmState(null);
                }}
              >
                {t('cancel')}
              </Button>
              <Button
                kind={confirmState.danger ? 'danger' : 'primary'}
                onClick={() => {
                  confirmState.resolve(true);
                  setConfirmState(null);
                }}
              >
                {confirmState.confirm ?? t('yes')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppContext.Provider>
  );
}

/** Tabs + the screen stack. A pushed screen covers the tabs; Back (Telegram's) closes it. */
function Main() {
  const { tab, setTab, stack, t, push, me } = useApp();
  const top = stack[stack.length - 1];
  if (top) {
    // Change 21: a screen of a feature this person doesn't have shows nothing and closes; early access shows a β bar.
    const fk = SCREEN_FEATURE[top.name];
    const state = fk ? (me?.features?.[fk] ?? 'on') : 'on';
    if (state === 'off') return <HiddenScreen key={top.key} />;
    return (
      <div className="screen-wrap" key={top.key}>
        {fk && state === 'early' && <EarlyRibbon k={fk} />}
        {renderScreen(top)}
      </div>
    );
  }
  const tabs: { id: string; icon: string; label: TKey }[] = [
    { id: 'home', icon: 'home', label: 'tab_home' },
    { id: 'history', icon: 'list', label: 'tab_history' },
    { id: 'analytics', icon: 'chart', label: 'tab_analytics' },
    { id: 'plan', icon: 'target', label: 'tab_plan' },
  ];
  return (
    <>
      <main className="tab-content">
        {tab === 'home' && <Home />}
        {tab === 'history' && <History />}
        {tab === 'analytics' && <AnalyticsScreen />}
        {tab === 'plan' && <PlanScreen />}
      </main>
      <nav className="tabbar" aria-label={t('tab_home')}>
        {tabs.slice(0, 2).map((x) => (
          <TabButton key={x.id} active={tab === x.id} icon={x.icon} label={t(x.label)} onClick={() => setTab(x.id)} />
        ))}
        <button type="button" className="tab-add" aria-label={t('tab_add')} onClick={() => push('add')}>
          <Icon name="plus" size={26} strokeWidth={2.2} />
        </button>
        {tabs.slice(2).map((x) => (
          <TabButton key={x.id} active={tab === x.id} icon={x.icon} label={t(x.label)} onClick={() => setTab(x.id)} />
        ))}
      </nav>
    </>
  );
}

function TabButton({ active, icon, label, onClick }: { active: boolean; icon: string; label: string; onClick: () => void }) {
  return (
    <button type="button" className={`tab${active ? ' is-active' : ''}`} aria-current={active ? 'page' : undefined} onClick={onClick}>
      <Icon name={icon} size={22} />
      <span>{label}</span>
    </button>
  );
}

function renderScreen(s: Screen): ReactNode {
  const p = s.params ?? {};
  switch (s.name) {
    case 'add':
      return <AddOperation opId={p.opId as number | undefined} type={p.type as 'expense' | 'income' | 'transfer' | undefined} categoryKey={p.categoryKey as string | undefined} amountMinor={p.amountMinor as number | undefined} note={p.note as string | undefined} />;
    case 'islamic':
      return <IslamicScreen />;
    case 'insights':
      return <InsightsScreen />;
    case 'settings':
      return <Settings />;
    case 'accounts':
      return <AccountsScreen />;
    case 'account':
      return <AccountEdit id={p.id as number | undefined} />;
    case 'categories':
      return <CategoriesScreen />;
    case 'category':
      return <CategoryEdit id={p.id as number | undefined} kind={(p.kind as 'expense' | 'income') ?? 'expense'} />;
    case 'templates':
      return <TemplatesScreen />;
    case 'template':
      return <TemplateEdit id={p.id as number | undefined} />;
    case 'invite':
      return <InviteScreen />;
    case 'owner':
      return <OwnerPanel />;
    case 'budget':
      return <BudgetEdit id={p.id as number | undefined} />;
    case 'recurring':
      return <RecurringEdit id={p.id as number | undefined} />;
    case 'goal':
      return <GoalEdit id={p.id as number | undefined} />;
    case 'debt':
      return <DebtEdit id={p.id as number | undefined} />;
    case 'history':
      return <History />;
    case 'delete-account':
      return <DeleteAccount />;
    case 'rates':
      return <RatesScreen />;
    case 'import':
      return <ImportScreen />;
    case 'circle':
      return <CircleScreen key={`${p.id}:${p.tab ?? ''}`} id={p.id as number} tab={p.tab as string | undefined} />;
    case 'circle-settings':
      return <CircleSettings id={p.id as number} />;
    case 'circle-new':
      return <CircleNew kind={(p.kind as 'family' | 'friends') ?? 'friends'} />;
    case 'circle-join':
      return <JoinCircleScreen invite={p.invite as InvitePreview} />;
    case 'split':
      return <SplitEdit circleId={p.circleId as number} id={p.id as number | undefined} prefill={p.prefill as SplitPrefill | undefined} />;
    case 'settle':
      return <SettleForm circleId={p.circleId as number} from={p.from as number | undefined} to={p.to as number | undefined} amount={p.amount as number | undefined} />;
    case 'gap-new':
      return <GapNew circleId={p.circleId as number} />;
    case 'event-new':
      return <EventNew circleId={p.circleId as number} />;
    case 'event':
      return <EventView circleId={p.circleId as number} eventId={p.eventId as number} />;
    case 'challenge-new':
      return <ChallengeNew circleId={p.circleId as number} />;
    case 'member':
      return <MemberScreen circleId={p.circleId as number} memberId={p.memberId as number} />;
    case 'fam-account':
      return <FamAccountNew circleId={p.circleId as number} />;
    case 'fam-op':
      return <FamOpEdit circleId={p.circleId as number} id={p.id as number | undefined} categoryKey={p.categoryKey as string | undefined} />;
    case 'fam-topup':
      return <FamTopUp circleId={p.circleId as number} />;
    case 'fam-budget':
      return <FamBudgetEdit circleId={p.circleId as number} key={p.key as string | undefined} amount={p.amount as number | undefined} />;
    case 'fam-goal':
      return <FamGoal circleId={p.circleId as number} id={p.id as number | undefined} />;
    case 'gift':
      return <GiftEdit circleId={p.circleId as number} id={p.id as number | undefined} direction={p.direction as 'given' | 'received' | undefined} />;
    case 'fund':
      return <FundEntryScreen circleId={p.circleId as number} kind={(p.kind as 'in' | 'out') ?? 'in'} />;
    case 'pocket':
      return <PocketScreen circleId={p.circleId as number} childId={p.childId as number} />;
    // Stage H: budgeting methods, Home widgets, money tools
    case 'home-edit':
      return <EditHome />;
    case 'method':
      return <MethodScreen />;
    case 'ratio':
      return <RatioScreen />;
    case 'kakeibo':
      return <KakeiboScreen />;
    case 'payfirst':
      return <PayFirstScreen />;
    case 'envelopes':
      return <EnvelopesScreen key={String(p.mode)} mode={(p.mode as 'envelopes' | 'jars') ?? 'envelopes'} />;
    case 'envelope':
      return <EnvelopeEdit mode={(p.mode as 'envelopes' | 'jars') ?? 'envelopes'} id={p.id as number | undefined} />;
    case 'envelope-money':
      return <EnvelopeMoney mode={(p.mode as 'envelopes' | 'jars') ?? 'envelopes'} id={p.id as number} action={(p.action as 'assign' | 'move') ?? 'assign'} />;
    case 'bigcosts':
      return <BigCostsScreen />;
    case 'bigcost':
      return <BigCostEdit id={p.id as number | undefined} />;
    case 'wishes':
      return <WishesScreen />;
    case 'wish':
      return <WishEdit />;
    case 'challenges':
      return <ChallengesScreen />;
    case 'pchallenge-new':
      return <PersonalChallengeNew />;
    case 'debtplan':
      return <DebtPlanScreen />;
    // Stage I: learn
    case 'learn':
      return <LearnScreen />;
    case 'course':
      return <CourseScreen courseKey={p.key as string} />;
    case 'lesson':
      return <LessonScreen key={String(p.key)} lessonKey={p.key as string} />;
    case 'glossary':
      return <GlossaryScreen />;
    case 'checkup':
      return <CheckupScreen />;
    case 'help':
      return <HelpScreen screen={p.screen as string} />;
    case 'news':
      return <NewsScreen />;
    // Stage K: money tools
    case 'loans':
      return <LoansScreen />;
    case 'loan':
      return <LoanScreen key={String(p.id)} id={p.id as number} />;
    case 'loan-edit':
      return <LoanEdit id={p.id as number | undefined} />;
    case 'loan-pay':
      return <LoanPay id={p.id as number} />;
    case 'loan-schedule':
      return <LoanSchedule id={p.id as number} />;
    case 'loan-letter':
      return <LoanLetter id={p.id as number} />;
    case 'wealth':
      return <WealthScreen />;
    case 'valuable':
      return <ValuableEdit id={p.id as number | undefined} />;
    case 'deposits':
      return <DepositsScreen />;
    case 'deposit':
      return <DepositScreen id={p.id as number} />;
    case 'deposit-edit':
      return <DepositEdit id={p.id as number | undefined} />;
    case 'gold':
      return <GoldScreen />;
    case 'gold-edit':
      return <GoldEdit id={p.id as number | undefined} />;
    case 'inflation':
      return <InflationScreen />;
    case 'utilities':
      return <UtilitiesScreen />;
    case 'meter':
      return <MeterScreen id={p.id as number} />;
    case 'meter-edit':
      return <MeterEdit id={p.id as number | undefined} />;
    case 'calendar':
      return <CalendarScreen />;
    case 'subscriptions':
      return <SubscriptionsScreen />;
    case 'review':
      return <ReviewScreen year={Boolean(p.year)} />;
    case 'paydays':
      return <PayDaysScreen />;
    // Change 20
    case 'about':
      return <AboutScreen />;
    // Change 21 (System)
    case 'sys-feature':
      return <FeatureAdminScreen key={String(p.key)} k={p.key as FeatureKey} />;
    case 'sys-testers':
      return <TestersScreen />;
    case 'sys-early':
      return <PersonEarlyScreen key={String(p.userId)} userId={p.userId as number} name={String(p.name ?? '')} />;
    case 'feedback':
      return <FeedbackScreen screen={p.screen as string | undefined} />;
    case 'calc':
      return <CalcScreen key={String(p.kind)} kind={(p.kind as 'loan' | 'deposit' | 'inflation' | 'save') ?? 'loan'} />;
    default:
      return <Home />;
  }
}



function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const { t } = useApp();
  const unlock = async () => {
    if (await biometricUnlock(t('lock_title'))) onUnlock();
  };
  useEffect(() => {
    unlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="gate">
      <div className="gate-icon">
        <Icon name="lock" size={28} />
      </div>
      <h1 className="gate-title">{t('lock_title')}</h1>
      <Button onClick={unlock} icon="lock">
        {t('lock_unlock')}
      </Button>
    </div>
  );
}

/** A crash in one screen shows a message with "Try again" instead of a blank page. */
class ErrorBoundary extends Component<{ children: ReactNode; t: ReturnType<typeof translator> }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error('[app] screen failed:', error instanceof Error ? error.message : error);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="gate">
        <div className="gate-icon">
          <Icon name="alert" size={28} />
        </div>
        <p className="gate-text">{this.props.t('err_server_error')}</p>
        <Button onClick={() => this.setState({ failed: false })}>{this.props.t('retry')}</Button>
      </div>
    );
  }
}
