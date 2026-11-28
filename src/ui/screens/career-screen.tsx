import { motion } from 'motion/react';
import { useState } from 'react';
import { formatDate } from '../../engine/core/calendar';
import type { ClubId } from '../../engine/core/ids';
import { formatUSD } from '../../engine/core/money';
import type { CareerView, MentorView, OfferView, PressView } from '../../engine/views';
import { Portrait } from '../visuals/portrait';
import { Loading, Money, Panel, StatTile, useCultureLookup } from '../components/ui';
import { Crest } from '../visuals/crest';
import { ClubLink } from '../components/club-link';
import { SeasonReviewsPanel } from '../components/season-review';
import { TrackRecordPanel } from '../components/report-panel';
import { RetirePanel } from '../components/career-end';
import { YourPlayersPanel } from '../components/your-players';
import { engine } from '../store/engine-client';
import { useEngineQuery, useGame } from '../store/game-store';

export function CareerScreen() {
  const c = useEngineQuery(() => engine.getCareer(), []);
  if (!c) return <Loading label="Reading your CV" />;
  return (
    <div className="flex flex-col gap-4">
      <header>
        <div className="panel-title text-flood-400">
          {c.backgroundLabel} · {c.difficulty} · based in {c.homeCity}
        </div>
        <h1 className="font-display text-5xl font-bold uppercase leading-none">{c.name}</h1>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Reputation" accent="var(--color-flood-400)" sub="Opens doors at bigger clubs">
          {c.reputation}
          <span className="text-sm text-mist-400">/100</span>
        </StatTile>
        <StatTile label="Signings" accent="var(--color-good-400)" sub={`${c.stats.placementsActive} still paying`}>
          {c.stats.signings}
        </StatTile>
        <StatTile label="Earned from scouting" accent="var(--color-sky-400)" sub="Signing + match bonuses">
          <Money value={c.stats.earned} animated />
        </StatTile>
        <StatTile
          label="Status"
          accent="var(--color-mist-300)"
          sub={c.employment.mode === 'fulltime' ? c.employment.club.name : `${c.employment.clients.length}/${c.employment.slots} clients`}
        >
          <span className="text-xl">{c.employment.mode === 'fulltime' ? c.employment.title : 'Freelance'}</span>
        </StatTile>
      </div>

      {c.offers.length > 0 && <OffersPanel offers={c.offers} career={c} />}
      {c.mentor && <MentorPanel m={c.mentor} />}
      {c.press.unlocked && <PressPanel p={c.press} />}
      <YourPlayersPanel c={c} />

      <SeasonReviewsPanel />
      <TrackRecordPanel />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_380px]">
        <EmploymentPanel c={c} />
        <ReputationPanel c={c} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_380px]">
        <TrustPanel c={c} />
        <Panel title={`Your background · ${c.backgroundLabel}`}>
          <div className="space-y-2 p-4">
            <ul className="space-y-1 text-[12px]">
              {c.perks.good.map((t) => (
                <li key={t} className="text-grass-300">
                  + {t}
                </li>
              ))}
              {c.perks.bad.map((t) => (
                <li key={t} className="text-alert-400">
                  − {t}
                </li>
              ))}
            </ul>
            <div className="panel-title pt-3 text-[11px]">Markets you know</div>
            {c.markets.map((m) => (
              <div key={m.countryId} className="grid grid-cols-[120px_1fr_24px] items-center gap-2 text-[12px]">
                <span className="truncate text-mist-300">{m.name}</span>
                <span className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <span className="block h-full rounded-full bg-grass-400" style={{ width: `${m.level}%` }} />
                </span>
                <span className="num text-right">{m.level}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      <RetirePanel />
    </div>
  );
}

function MentorPanel({ m }: { m: MentorView }) {
  const { careerAction } = useGame();
  const cultureOf = useCultureLookup();
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState<string>();
  return (
    <Panel title="Your mentor" right={<span className="text-[11px] text-mist-400">since {formatDate(m.since)}</span>}>
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <Portrait seed={m.portraitSeed} culture={cultureOf(m.nationalityId)} size={44} age={50} className="rounded-md" />
          <div className="min-w-0 flex-1">
            <div className="font-semibold">{m.name}</div>
            <div className="text-[12px] text-mist-400">
              Reputation {m.reputation} · {m.signings} signing{m.signings === 1 ? '' : 's'} on his record
            </div>
            <ul className="mt-2 list-disc pl-4 text-[12px] text-mist-300">
              <li>His clubs take your pitches and treat you as at least known (standing {m.standingFloor}).</li>
              <li>
                Clubs take a pitch by phone from standing {m.phoneTrust} (normally {m.normalPhoneTrust}).
              </li>
              <li>He passes you briefs from his clubs that he can't take.</li>
              <li>
                He keeps {m.cutPct}% of what you earn: <Money value={m.taken} /> so far.
              </li>
            </ul>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {m.clients.map((cl) => (
            <span key={cl.id} className="inline-flex items-center gap-1.5 rounded-md bg-white/[0.04] px-2 py-1 text-[12px]">
              <Crest club={cl} size={16} />
              <ClubLink club={cl} />
              <TrustBar value={cl.trust} />
            </span>
          ))}
        </div>
        {message ? (
          <div className="text-sm text-mist-200">{message}</div>
        ) : confirm ? (
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <span className={m.earlyLeave ? 'text-alert-400' : 'text-mist-300'}>
              {m.earlyLeave
                ? `It's not a year yet (that's ${formatDate(m.termEndsOn)}). His clubs will hear his side of it and think less of you.`
                : 'You part on good terms, and his clubs will still take your call in person.'}
            </span>
            <button
              className="btn-ghost text-xs"
              onClick={() =>
                void careerAction(async () => {
                  setMessage((await engine.leaveMentor()).message);
                })
              }
            >
              Leave anyway
            </button>
            <button className="btn-ghost text-xs" onClick={() => setConfirm(false)}>
              Stay
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3 text-[11px] text-mist-400">
            <button className="btn-ghost text-xs" onClick={() => setConfirm(true)}>
              Go it alone
            </button>
            {m.earlyLeave ? `Stay until ${formatDate(m.termEndsOn)} to part on good terms.` : 'You have done your year: you can leave on good terms.'}
          </div>
        )}
      </div>
    </Panel>
  );
}

function OffersPanel({ offers, career }: { offers: OfferView[]; career: CareerView }) {
  const { careerAction } = useGame();
  const [error, setError] = useState<string>();
  const act = (fn: () => Promise<unknown>) => careerAction(fn).catch((e) => setError(e instanceof Error ? e.message : 'That did not work.'));
  return (
    <Panel title={`Offers (${offers.length})`} right={<span className="text-[11px] text-mist-400">Each offer stands for three weeks</span>}>
      <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2">
        {offers.map((o, i) => (
          <OfferCard key={o.id} o={o} i={i} career={career} act={act} />
        ))}
      </div>
      {error && <div className="px-4 pb-3 text-sm text-alert-400">{error}</div>}
    </Panel>
  );
}

function OfferCard({ o, i, career, act }: { o: OfferView; i: number; career: CareerView; act: (fn: () => Promise<unknown>) => void }) {
  const [focus, setFocus] = useState<'standard' | 'salary' | 'bonuses'>('standard');
  const [extended, setExtended] = useState(false);
  const pick = o.terms?.find((t) => t.focus === focus);
  const salary = pick ? (extended ? pick.extendedSalary : pick.salary) : o.salary;
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: i * 0.05 }}
      className="rounded-xl border border-flood-400/30 bg-flood-500/5 p-4"
    >
      <div className="flex items-center gap-3">
        <Crest club={o.club} size={36} />
        <div className="min-w-0 flex-1">
          <div className="text-[10px] uppercase tracking-wider text-flood-300">
            {o.kind === 'client' ? 'Freelance client' : o.renewal ? 'Contract renewal' : 'Full-time job'}
          </div>
          <ClubLink club={o.club} className="block max-w-full font-semibold" />
          <div className="truncate text-[11px] text-mist-400">
            {o.club.leagueName} · {o.club.cityName}, {o.club.countryName}
          </div>
        </div>
      </div>
      {o.kind === 'fulltime' ? (
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <Mini label="Role" value={o.title!} />
          <Mini label="Salary" value={`${formatUSD(salary!)}/yr`} />
          <Mini label="Expenses abroad" value={`${Math.round(o.expenseCover * 100)}%`} />
        </div>
      ) : (
        <div className="mt-3 text-[12px] text-mist-300">Work for them alongside your other clients, at freelance rates.</div>
      )}
      <div className="mt-2 text-[11px] text-mist-400">
        {o.kind === 'fulltime' &&
          `${o.seasons} season${o.seasons === 1 ? '' : 's'} · full-time means pitching only to them, at full-time rates (${o.signingPct}% signing bonus, ×1 match bonuses). ${o.bonuses}. `}
        {o.kind === 'fulltime' &&
          career.employment.mode === 'freelance' &&
          career.employment.clients.length > 0 &&
          'You would give up your freelance clients. '}
        Expires {formatDate(o.expiresOn)}.
      </div>
      {o.terms && (
        <div className="mt-3 space-y-2">
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Contract terms">
            {o.terms.map((t) => (
              <button
                key={t.focus}
                role="radio"
                aria-checked={focus === t.focus}
                className={`rounded-md border px-2 py-1 text-[11px] ${focus === t.focus ? 'border-grass-400/60 bg-grass-500/15 text-grass-200' : 'border-white/10 text-mist-300 hover:border-white/25'}`}
                onClick={() => setFocus(t.focus)}
              >
                {t.label}
              </button>
            ))}
            <label className="ml-auto inline-flex items-center gap-1.5 text-[11px] text-mist-300">
              <input type="checkbox" checked={extended} onChange={(ev) => setExtended(ev.target.checked)} />
              {(o.seasons ?? 2) + 1} seasons
            </label>
          </div>
          <div className="text-[11px] text-mist-400">
            {pick?.blurb}{' '}
            {extended ? 'An extra season: 5% less salary, but a sacking pays up to a year of salary.' : 'A sacking pays up to six months of salary.'}
          </div>
        </div>
      )}
      <div className="mt-3 flex gap-2">
        <button
          className="btn-primary flex-1 text-xs"
          onClick={() => void act(() => engine.acceptOffer(o.id, o.terms ? { focus, extended: extended || undefined } : undefined))}
        >
          Accept
        </button>
        <button className="btn-ghost flex-1 text-xs" onClick={() => void act(() => engine.declineOffer(o.id))}>
          Decline
        </button>
      </div>
    </motion.div>
  );
}

const Mini = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-md bg-white/[0.04] px-1 py-1.5">
    <div className="truncate text-[12px] font-bold">{value}</div>
    <div className="text-[9px] uppercase tracking-wider text-mist-400">{label}</div>
  </div>
);

function TrustBar({ value }: { value: number }) {
  const c = value >= 60 ? 'var(--color-scale-2)' : value >= 30 ? 'var(--color-scale-3)' : value >= 12 ? 'var(--color-scale-4)' : 'var(--color-scale-6)';
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-1.5 w-20 overflow-hidden rounded-full bg-white/[0.06]">
        <span className="block h-full rounded-full" style={{ width: `${value}%`, background: c }} />
      </span>
      <span className="num text-[11px] text-mist-300">{value}</span>
    </span>
  );
}

function EmploymentPanel({ c }: { c: CareerView }) {
  const { careerAction, navigate } = useGame();
  const [confirm, setConfirm] = useState<string>();
  const e = c.employment;
  if (e.mode === 'fulltime') {
    return (
      <Panel title="Employment">
        <div className="flex flex-wrap items-center gap-4 p-4">
          <Crest club={e.club} size={56} />
          <div className="min-w-0 flex-1">
            <div className="text-[11px] uppercase tracking-wider text-flood-300">{e.title}</div>
            <ClubLink club={e.club} className="block font-display text-3xl font-bold uppercase leading-none" />
            <div className="mt-1 text-sm text-mist-300">
              {formatUSD(e.salary)} a year · work expenses paid in full at home, {Math.round(e.expenseCover * 100)}% abroad · since {formatDate(e.since)}
            </div>
            <div className="mt-1 text-[12px] text-mist-400">{e.bonuses}.</div>
            <div className="mt-1 text-[12px] text-mist-400">{e.terms}.</div>
            <div className="mt-1 text-[12px] text-mist-400">
              Contract until {formatDate(e.until)} · standing <TrustBar value={e.trust} />{' '}
              {e.trust < 20 && <span className="text-alert-400">· below 12 you'll be dismissed</span>}
            </div>
          </div>
          {e.leavingOn ? (
            <span className="chip border-alert-500/40 text-alert-400">Leaving {formatDate(e.leavingOn)}</span>
          ) : confirm === 'resign' ? (
            <span className="flex gap-2">
              <button
                className="btn-ghost border-alert-500/50 text-xs text-alert-400"
                onClick={() => void careerAction(() => engine.resign()).then(() => setConfirm(undefined))}
              >
                Confirm: 4 weeks' notice
              </button>
              <button className="btn-ghost text-xs" onClick={() => setConfirm(undefined)}>
                Cancel
              </button>
            </span>
          ) : (
            <button className="btn-ghost text-xs" onClick={() => setConfirm('resign')}>
              Resign…
            </button>
          )}
        </div>
        {e.windowPlan && <WindowPlanCard plan={e.windowPlan} />}
      </Panel>
    );
  }
  return (
    <Panel
      title={`Freelance · ${e.clients.length}/${e.slots} clients`}
      right={<span className="text-[11px] text-mist-400">You can only recommend to clients</span>}
    >
      {e.clients.length === 0 ? (
        <div className="p-6 text-sm text-mist-400">
          No clients yet. Meet a club's Head Coach a few times, then propose a scouting agreement from the club page or the recommend dialog. Clubs also invite
          you as your name grows.
        </div>
      ) : (
        <ul>
          {e.clients.map((cl) => (
            <li key={cl.id} className="flex items-center gap-3 border-b border-white/[0.04] px-4 py-2.5">
              <Crest club={cl} size={24} />
              <button className="min-w-0 flex-1 text-left hover:text-grass-300" onClick={() => navigate({ screen: 'club', id: cl.id })}>
                <span className="block truncate font-semibold">{cl.name}</span>
                <span className="block text-[11px] text-mist-400">
                  {cl.cityName} · <span title="Their monthly retainer: paid on the 1st, signings or not">{formatUSD(cl.retainer)}/month</span>
                </span>
              </button>
              <ReviewChip r={cl.review} />
              <TrustBar value={cl.trust} />
              {confirm === cl.id ? (
                <span className="flex gap-1">
                  <button
                    className="rounded bg-alert-500 px-2 py-1 text-[11px] font-bold text-white"
                    onClick={() => void careerAction(() => engine.dropClient(cl.id as ClubId)).then(() => setConfirm(undefined))}
                  >
                    Drop
                  </button>
                  <button className="rounded px-2 py-1 text-[11px] text-mist-300" onClick={() => setConfirm(undefined)}>
                    Keep
                  </button>
                </span>
              ) : (
                <button
                  className="rounded px-2 py-1 text-[11px] text-mist-400 hover:text-alert-400"
                  onClick={() => setConfirm(cl.id)}
                  title="Ends open negotiations with this club"
                >
                  Drop…
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

const PRESS_TONE: Record<PressView['label'], string> = {
  hostile: 'text-alert-400',
  cool: 'text-alert-300',
  neutral: 'text-mist-200',
  warm: 'text-good-300',
  darling: 'text-flood-300',
};
const ROLE_LABEL: Record<PressView['reasons'][number]['role'], string> = { rival: 'Rival scout', pundit: 'Pundit', reporter: 'Reporter', agency: 'Rival agency', you: 'You' };

function PressPanel({ p }: { p: PressView }) {
  const { careerAction, navigate } = useGame();
  const [error, setError] = useState<string>();
  const flip = () => {
    setError(undefined);
    void careerAction(() => engine.setPressOpen(!p.open)).catch((e) => setError(e instanceof Error ? e.message : 'That did not work.'));
  };
  const pct = ((p.standing + 50) / 100) * 100;
  return (
    <Panel
      title="The press"
      right={
        <button
          className={`rounded px-2.5 py-1 text-[11px] font-semibold ${p.open ? 'text-mist-300 hover:text-mist-100' : 'bg-flood-500/90 text-night-950 hover:bg-flood-400'} disabled:opacity-40`}
          disabled={!p.canSwitch}
          title={p.canSwitch ? undefined : p.switchReason}
          onClick={flip}
        >
          {p.open ? 'Go quiet' : 'Open your door to the press'}
        </button>
      }
    >
      <div className="p-4">
        {!p.open ? (
          <p className="text-[12px] text-mist-300">
            You're keeping your head down. Open up and the paper will write about you: good press brings clubs to you, but your rivals get a stage to doubt you, call you out
            and spread stories. You can go quiet again once a season.
          </p>
        ) : (
          <>
            <div className="flex items-baseline gap-2">
              <span className={`font-display text-2xl font-bold uppercase ${PRESS_TONE[p.label]}`}>{p.label}</span>
              <span className="num text-sm text-mist-400">
                {p.standing > 0 ? '+' : ''}
                {p.standing}
              </span>
            </div>
            <div className="relative mt-2 h-1.5 rounded-full bg-white/[0.06]" aria-label={`Press standing ${p.standing} of ±50`}>
              <span className="absolute left-1/2 top-1/2 h-3 w-px -translate-y-1/2 bg-white/20" />
              <span
                className={`absolute top-0 h-full rounded-full ${p.standing >= 0 ? 'bg-good-400' : 'bg-alert-500'}`}
                style={p.standing >= 0 ? { left: '50%', width: `${pct - 50}%` } : { left: `${pct}%`, width: `${50 - pct}%` }}
              />
            </div>
            {p.effect && <div className="mt-2 text-[12px] text-mist-300">{p.effect}</div>}
            {p.feud && (
              <div className="mt-3 flex items-center gap-3 rounded-lg border border-alert-500/30 bg-alert-500/[0.06] px-3 py-2">
                <span className="min-w-0 flex-1 text-[12px] text-mist-200">
                  <b className="text-alert-300">Feud with {p.feud.name}</b> until {formatDate(p.feud.until)}: he has a go at you most weeks
                  {p.feud.nemesis ? ', his rumours come more often, and this season’s head-to-head counts double' : ''}.
                </span>
                <button
                  className="shrink-0 rounded px-2 py-1 text-[11px] font-semibold text-mist-200 hover:bg-white/[0.06]"
                  onClick={() => {
                    setError(undefined);
                    void careerAction(() => engine.makePeace()).catch((e) => setError(e instanceof Error ? e.message : 'That did not work.'));
                  }}
                >
                  Make peace · −2 press
                </button>
              </div>
            )}
            {p.question && (
              <div className="mt-3 rounded-lg border border-flood-400/30 bg-flood-500/[0.06] p-3">
                <div className="text-[11px] uppercase tracking-wide text-flood-300">
                  {p.question.reporter} wants a word · answer by {formatDate(p.question.expiresOn)}
                </div>
                <div className="mt-1 font-serif text-[15px] italic text-mist-50">“{p.question.text}”</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {p.question.answers.map((a) => (
                    <button
                      key={a.key}
                      className="rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-2 text-left hover:border-flood-400/50 hover:bg-white/[0.06]"
                      onClick={() => {
                        setError(undefined);
                        void careerAction(() => engine.answerPress(a.key)).catch((e) => setError(e instanceof Error ? e.message : 'That did not work.'));
                      }}
                    >
                      <span className="block text-[13px] font-semibold text-mist-50">{a.label}</span>
                      <span className="block text-[11px] text-mist-400">{a.effect}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {p.reasons.length === 0 ? (
              <div className="mt-3 text-[12px] text-mist-400">Nothing in the paper about you yet. Big signings, hits and flops get written about.</div>
            ) : (
              <ul className="mt-3 divide-y divide-white/[0.05]">
                {p.reasons.map((r) => (
                  <li key={r.id} className="flex items-start gap-3 py-2">
                    <span className={`num w-9 shrink-0 text-right text-[12px] font-bold ${r.value >= 0 ? 'text-good-300' : 'text-alert-400'}`}>
                      {r.value > 0 ? '+' : ''}
                      {r.value.toFixed(1)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-serif text-[13px] italic text-mist-100">“{r.quote}”</span>
                      <span className="block text-[11px] text-mist-400">
                        {r.speaker}, {ROLE_LABEL[r.role].toLowerCase()} · {formatDate(r.date)}
                        {r.player && (
                          <>
                            {' · '}
                            <button className="hover:text-grass-300" onClick={() => navigate({ screen: 'player', id: r.player!.id })}>
                              {r.player.name}
                            </button>
                          </>
                        )}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-2 text-[11px] text-mist-400">Each story fades by half every two months.</div>
          </>
        )}
        {error && <div className="mt-2 text-[11px] text-alert-400">{error}</div>}
      </div>
    </Panel>
  );
}

function ReputationPanel({ c }: { c: CareerView }) {
  return (
    <Panel title="Reputation">
      <div className="p-4">
        <div className="relative h-2 rounded-full bg-white/[0.06]">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-flood-500 to-flood-300"
            initial={{ width: 0 }}
            animate={{ width: `${c.reputation}%` }}
            transition={{ duration: 0.9 }}
          />
          {c.milestones.map((m) => (
            <span
              key={m.reputation}
              className="absolute top-1/2 h-3 w-0.5 -translate-y-1/2"
              style={{ left: `${m.reputation}%`, background: m.reached ? 'var(--color-flood-400)' : 'var(--color-night-500)' }}
            />
          ))}
        </div>
        <ul className="mt-3 space-y-1.5">
          {c.milestones.map((m) => (
            <li key={m.reputation} className={`flex gap-2 text-[12px] ${m.reached ? 'text-mist-200' : 'text-mist-400/70'}`}>
              <span className={`num w-6 text-right font-bold ${m.reached ? 'text-flood-300' : ''}`}>{m.reputation}</span>
              <span>
                {m.reached ? '✓ ' : ''}
                {m.label}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-3 text-[11px] text-mist-400">Reputation grows with every completed signing: more for bigger clubs and bigger upgrades.</div>
      </div>
    </Panel>
  );
}

function TrustPanel({ c }: { c: CareerView }) {
  const navigate = useGame((s) => s.navigate);
  return (
    <Panel title="Standing by club" right={<span className="text-[11px] text-mist-400">How well the coach knows you, plus your record there</span>}>
      {c.clubs.length === 0 ? (
        <div className="p-6 text-sm text-mist-400">You haven't met anyone yet.</div>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-mist-400">
              <th className="py-2 pl-4 font-medium">Club</th>
              <th className="font-medium">Standing</th>
              <th className="num text-right font-medium">Signings</th>
              <th className="pr-4 text-right font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {c.clubs.map((r) => (
              <tr key={r.club.id} className="data-row" onClick={() => navigate({ screen: 'club', id: r.club.id })}>
                <td className="py-2 pl-4">
                  <span className="flex items-center gap-2">
                    <Crest club={r.club} size={18} />
                    {r.club.name}
                  </span>
                </td>
                <td>
                  <TrustBar value={r.trust} />
                </td>
                <td className="num text-right">
                  {r.signings}
                  {r.weakPitches ? <span className="text-alert-400"> · {r.weakPitches}✕</span> : ''}
                </td>
                <td className="pr-4 text-right text-[12px]">
                  {r.status === 'employer' ? (
                    <span className="text-flood-300">Employer</span>
                  ) : r.status === 'client' ? (
                    <span className="text-grass-300">Client</span>
                  ) : r.status === 'mentor' ? (
                    <span className="text-sky-300">Mentor’s client</span>
                  ) : (
                    <span className="text-mist-400">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

const OUTLOOK = {
  delighted: { label: 'Delighted', cls: 'border-good-400/30 text-good-300' },
  satisfied: { label: 'On track', cls: 'border-white/15 text-mist-200' },
  'at-risk': { label: 'Wants more', cls: 'border-flood-400/35 text-flood-300' },
  leaving: { label: 'Will drop you', cls: 'border-alert-400/40 text-alert-400' },
} as const;

/** How a client's next quarterly review is shaping up, with the tally (and any rival) behind it on hover. */
function ReviewChip({ r }: { r: Extract<CareerView['employment'], { mode: 'freelance' }>['clients'][number]['review'] }) {
  if (r.grace) return <span className="chip hidden text-mist-400 sm:inline-flex">New client</span>;
  const o = OUTLOOK[r.outlook];
  const rival = r.rival
    ? ` ${r.rival.name} brought them ${r.rival.signings} player${r.rival.signings === 1 ? '' : 's'} (worth ${r.rival.score} to them now, against your ${r.score}).`
    : '';
  const tip = `Last year: ${r.deals} deals, ${r.briefs} briefs delivered${r.failed ? `, ${r.failed} failed` : ''}${r.hits ? `, ${r.hits} hits` : ''}${r.flops ? `, ${r.flops} flops` : ''}: ${r.score} against their bar of ${r.bar}.${rival} Next review ${formatDate(r.reviewOn)}.${r.warnedOn !== undefined ? ` They warned you on ${formatDate(r.warnedOn)}.` : ''}`;
  const label = r.behind && r.rival && r.outlook !== 'leaving' ? `Behind ${r.rival.name.split(' ').slice(-1)[0]}` : o.label;
  return (
    <span className={`chip shrink-0 text-[11px] ${o.cls}`} title={tip}>
      {label}
    </span>
  );
}

type WindowPlanView = NonNullable<Extract<CareerView['employment'], { mode: 'fulltime' }>['windowPlan']>;

/** Full-time: the club's plan for the transfer window, as a checklist. */
function WindowPlanCard({ plan }: { plan: WindowPlanView }) {
  const navigate = useGame((g) => g.navigate);
  const items = plan.buys.length + plan.sells.length;
  const done = plan.buys.filter((b) => b.done).length + plan.sells.filter((x) => x.done).length;
  const tick = (ok: boolean) => <span className={ok ? 'text-grass-300' : 'text-mist-500'}>{ok ? '✓' : '○'}</span>;
  return (
    <div className="mx-4 mb-4 rounded-lg border border-white/10 bg-white/[0.03] p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="panel-title text-[11px] text-flood-300">Window plan</div>
        <div className="text-[11px] text-mist-400">
          {plan.result === 'done'
            ? `Delivered: ${formatUSD(plan.bonus)} bonus paid`
            : plan.result === 'missed'
              ? `Window shut: ${done} of ${items} delivered`
              : `${done}/${items} done · until ${formatDate((plan.closes - 1) as typeof plan.closes)} · bonus ${formatUSD(plan.bonus)} · budget ${formatUSD(plan.budget, { compact: true })}`}
        </div>
      </div>
      <ul className="mt-2 space-y-1 text-sm">
        {plan.buys.map((b) => (
          <li key={b.position} className="flex items-center gap-2">
            {tick(b.done)} Sign a <b>{b.position}</b>
          </li>
        ))}
        {plan.sells.map((x) => (
          <li key={x.player.id} className="flex items-center gap-2">
            {tick(x.done)} Sell{' '}
            <button className="font-semibold hover:text-grass-300" onClick={() => navigate({ screen: 'player', id: x.player.id })}>
              {x.player.name}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
