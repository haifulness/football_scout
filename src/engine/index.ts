import { clamp } from './core/rng';
import { WINDOW_BONUS } from './systems/window-plan';
import { ATTRIBUTE_LABEL } from './model/player';
import { answerConsultation, finderFee } from './systems/consultations';
import type { ConsultationAnswer } from './model/consultation';
import {
  MENTOR_CUT,
  MENTOR_PHONE_TRUST,
  MENTOR_STANDING,
  MENTOR_TERM_DAYS,
  leaveMentor,
  mentorClients,
  mentorOf,
} from './systems/mentor';
import { CAREER_START, addDays, ageOn, formatDate, isTransferWindow, makeDate, toParts, type GameDate } from './core/calendar';
import type { CityId, ClubId, CountryId, LeagueId, PlayerId, StaffId } from './core/ids';
import { formatUSD, usd, type USD } from './core/money';
import { generateWorld, type ProgressFn } from './generation/world-generator';
import type { Club, ClubOfficial } from './model/club';
import type { Player } from './model/player';
import { POSITIONS } from './model/player';
import { isInboxItem, type Fixture, type NewsItem, type PlayerMatchLine, type SeasonStats } from './model/season';
import type { CareerSetup, ContractTerms, SearchFilters, SearchRecord } from './model/scout';
import type { GameState } from './model/world-state';
import { seasonWindow } from './systems/fixtures';
import { TRAITS_REVEAL_LEVEL, VIDEO_KNOWLEDGE_CAP, attributeRanges, estimate, fog, freshness, seenOn } from './systems/knowledge';
import { TRAIT_INFO, characterOf, characterView, knownTraits } from './systems/character';
import { aftercareCheck, isSettling, settleForecast, settlePenalty } from './systems/settling';
import { taxDay, taxFor, weeklyLiving } from './systems/overheads';
import { clientReview, nextReview, retainerOf } from './systems/client-review';
import { agenciesIn, matchOffer, releaseToRival } from './systems/rival-agencies';
import { activeSmear, headToHead, isNemesis, nemesisOf } from './systems/nemesis';
import { ROUND_LABEL, groupTable } from './systems/tournaments';
import { analysisCheck, askCoach, askCoachCheck, askPlayer, askPlayerCheck, buyInsider, dataCost, insiderCheck, insidePlayers, sendAnalyst, swapCheck, swapRivals, swapWithRival, toggleData } from './systems/club-asks';
import { pressLeads, readLevel, seenAverage, seenNeeds, studyClub, studyDays, studyResult, tierOf } from './systems/club-read';
import {
  SPONSOR_REP,
  isSponsor,
  maxSponsorships,
  nextIntake,
  sponsorAcademy,
  sponsorCheck,
  stopSponsoring,
} from './systems/academy';
import { STYLE_INFO, fitLabel, styleAttrs, styleFit, styleOf, type ClubStyle } from './systems/styles';
import { START_MORALE, latestVerdict, moodOf, placementForm, visitCheck } from './systems/placement-stories';
import type { TraitId } from './model/player';
import { MAX_FOCUS, validateFocus, writeAttendedMatch } from './systems/matchday';
import {
  meet,
  meetingInfo,
  metToday,
  nextLiveOption,
  relationshipLabel,
  startLiveScouting,
  type MeetTarget,
  type MeetingResult,
} from './systems/fieldwork';
import { nightlyCost, quoteTravel, startTravel } from './systems/travel';
import {
  acceptMission,
  declineMission,
  describeRequirements,
  inOvertime,
  missionDeals,
  discussMission,
  negotiateMission,
  negotiationOptions,
} from './systems/missions';
import type { NegotiationKey } from './model/mission';
import { STYLE_INFO as RIVAL_STYLE_INFO, knownInterest, rivalName, rivalStyle } from './systems/rivals';
import {
  MAX_TASK_WEEKS,
  refreshMarket,
  assignTask,
  describeArea,
  fireAssistant,
  hireAssistant,
  recallAssistant,
  skillCeiling,
  taskExpenses,
  ownStaff,
  staffAvailable,
} from './systems/assistants';
import type { AssistantBrief } from './model/assistant';
import { inLocation } from './systems/scouting';
import { MAX_REPRESENTED, REPRESENT_RAPPORT, acceptMandate, declineMandate, mandateCommission, pitchRights, represent, representCheck, stopRepresenting } from './systems/market';
import { BANKRUPTCY_DAYS, SIGNING_PCT } from './systems/payouts';
import {
  AGREEMENT_GATE,
  EXPENSE_COVER,
  acceptOffer,
  agreementCheck,
  clubRecord,
  clubTrust,
  standingReasons,
  standingLabel,
  AGREEMENT_MIN_STANDING,
  declineOffer,
  dropClient,
  proposeAgreement,
  resign,
  seasonBonusTerms,
  bonusMult,
  salaryUnder,
  TERMS,
} from './systems/employment';
import { REMOTE_PITCH_TRUST, clubPositionalAverage, competition, defaultPitchPosition, formationPositions, pitch, pitchFee, remotePitchCheck, repitchCheck, repitchMessage, signOffProbability, type PitchArgs, playerChance, wageCeiling, newArrivalCheck } from './systems/deals';
import { canAfford, wageRoomFor, briefWage, freeAgentWage, offeredWage, transferFee, brokeredWage, isNewArrival, settledOn, STEP_UP_RAISE } from './systems/transfers';
import type { Deal, Official, Placement } from './model/deal';
import { earningsByKind, earningsTotal } from './model/deal';
import type { Mission } from './model/mission';
import type { Position } from './model/player';
import { BACKGROUNDS, completeSearch, createCareer, estimateSearch, startSearch, videoCheck, videoGain, watchVideo, ScoutingError } from './systems/scouting';
import { leagueTable } from './systems/season';
import { bestXI, squadNeeds, type SlotNeed } from './systems/squad-needs';
import { promotionSpots } from './systems/standings';
import { advanceDays, advanceToNextMatchday, advanceUntilEvent, nextMatchDate, type AdvanceResult } from './tick';
import {
  accuracyTrust,
  openReport,
  RECORD_MIN_REVIEWED,
  REPORT_MIN_KNOWLEDGE,
  REVIEW_DAYS,
  trackRecord,
  fileReportOnPitch,
  reportFromEstimate,
} from './systems/reports';
import { careerSummary, retire, type CareerSummary } from './systems/career-end';
import { SCENARIOS, scenarioProgress } from './systems/scenarios';
import {
  AGENCY_REP,
  FOUNDING_COST,
  MAX_OFFICES,
  agencyCheck,
  clientCapacity,
  closeOffice,
  foundAgency,
  hqUpkeep,
  officeCountry,
  officeRent,
  officeSetupCost,
  openOffice,
  placeAssistant,
  staffCapacity,
} from './systems/agency';
import { HQ, type AgencyLogo } from './model/agency';
import { SPECIALTY_RULES, matchingSpecialties, objectiveProgress, specialtyProgress } from './systems/goals';
import type { Objective } from './model/goals';
import { VERDICT_LABEL, type ScoutReport, type Verdict } from './model/report';
import { huntAction, huntOptions, huntPlace, type HuntMethod } from './systems/hunts';
import { isUnlocked, nextUnlock } from './systems/unlocks';
import { buildTouchline, ensurePredictions } from './systems/newspaper';
import { dressingRoom, latestAbout, storyLine, yourRead } from './systems/unrest';
import { moveOptions, stepIn, talkFactors, talkStatus, type MoveKey } from './systems/talks';
import { ANSWERS, WARM, answerPress, gossip, makePeace, pressLabel, pressOpen, pressReasons, pressStanding, pressSwitchCheck, setPressOpen } from './systems/press';
import type { AnswerKey, PressItem } from './model/press';
import { patienceNoes, coachNoes, coldUntil, hitRate, pitchPressure } from './systems/pitch-pressure';
import { DELEGATE_SKILL, MAX_DELEGATE_PITCHES, MAX_LEADS, STAFF_CUT, delegateCheck, delegateMandate, delegateMission, delegateSaleCheck, recallJob } from './systems/delegation';
import { answerBoardAsk, boardOdds, ensurePresidents, needsBoard, presidentOf, presidentView } from './systems/board';
import { attendCheck, attendEvent, ensureSeasonEvents, eventEnd, eventLabel, eventStatus } from './systems/events';
import { closeDeadline, DEADLINE_ACTION_HOURS, DEADLINE_FEE_PREMIUM, passDeadlineHours } from './systems/deadline';
import type {
  AdvanceSummary,
  AssistantView,
  BoardAskView,
  ConsultationView,
  BoardPreview,
  ClubBadge,
  ClubRow,
  ClubView,
  Clock,
  CountrySummary,
  CountryView,
  FeaturedLeague,
  FixtureView,
  LeagueView,
  OfficialView,
  PlayerRow,
  PlayerView,
  CareerView,
  ClubSuggestion,
  ClubWorkView,
  DealEventView,
  DealView,
  FinancesView,
  LiveView,
  MissionFitView,
  MissionView,
  MissionRecommendationView,
  MandateView,
  OnboardingView,
  PlacementView,
  PressItemView,
  PressView,
  StaffView,
  GlobalSearchResults,
  TaskEstimateView,
  RivalInterestView,
  RivalsView,
  GazetteNeed,
  GazetteView,
  HomeItem,
  HomeView,
  CalendarEntry,
  CalendarView,
  TournamentView,
  TournamentPlayerView,
  AcademyView,
  ScoutingEventView,
  MarketView,
  DiscoveryView,
  PayoutView,
  OfficialPitchView,
  PitchPreview,
  LegacyView,
  PlacementForm,
  PlacementPinView,
  TrophyView,
  WallClubView,
  AgencyView,
  GoalsView,
  ObjectiveView,
  LocationTree,
  MeetingView,
  TravelQuoteView,
  ScoutView,
  SearchEstimateView,
  SearchSummary,
  SearchView,
  StatLine,
  TableRowView,
  WorldSummary,
  AttendedMatchView,
  DeadlineView,
  HuntView,
  MatchDayPlayer,
  MatchDayView,
  ReportDraft,
  ReportView,
  TrackRecordView,
  SeasonReviewView,
} from './views';

const PRIORITY_LABELS: Record<string, string> = {
  tacticalFit: 'Tactical fit',
  currentAbility: 'Current ability',
  potential: 'Potential',
  value: 'Value for money',
  resale: 'Resale value',
  marketing: 'Marketing appeal',
  personality: 'Personality',
};

const LEDGER_LABELS: Record<string, string> = {
  'starting-funds': 'Starting savings',
  search: 'Searches',
  video: 'Video analysis',
  travel: 'Travel',
  accommodation: 'Hotels',
  ticket: 'Match tickets',
  meeting: 'Meetings & pitches',
  'signing-bonus': 'Signing bonuses',
  'match-bonus': 'Match bonuses',
  salary: 'Salary',
  'mission-reward': 'Mission rewards',
  'sale-commission': 'Sale commissions',
  assistant: 'Assistant wages',
  'assistant-task': 'Assistant tasks',
  award: 'Goals & awards',
  agency: 'Agency upkeep & rent',
  'agency-setup': 'Agency setup',
  'agency-cut': 'Agency deals',
  'mentor-cut': 'Mentor’s share',
  consultation: 'Player consultations',
  campaign: 'Profile campaigns',
  living: 'Living costs',
  tax: 'Tax',
  academy: 'Academies',
  'training-fee': 'Training fees',
  'sell-on': 'Sell-on shares',
  retainer: 'Client retainers',
};

const isInbox = isInboxItem;

/** Lower-case and strip accents, so "markovic" finds "Marković". */
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const seasonLabel = (year: number) => `${year}/${String(year + 1).slice(2)}`;

/** Engine facade: owns the GameState, runs commands, and answers UI queries with small view models. */
const traitView = (id: TraitId) => ({ id, ...TRAIT_INFO[id] });
const styleView = (id: ClubStyle, pos?: Position) => ({
  id,
  label: STYLE_INFO[id].label,
  blurb: STYLE_INFO[id].blurb,
  attrs: (pos ? styleAttrs(id, pos) : STYLE_INFO[id].attrs).map((a) => ATTRIBUTE_LABEL[a]),
});

export class Engine {
  protected state?: GameState;

  generate(seed: number, onProgress?: ProgressFn): WorldSummary {
    this.state = generateWorld(seed, onProgress);
    ensurePresidents(this.state);
    return this.getWorldSummary();
  }

  protected get s(): GameState {
    if (!this.state) throw new Error('No world loaded');
    return this.state;
  }

  // ── Commands ──

  advance(days: number): AdvanceSummary {
    this.assertActive();
    this.assertNoDeadline();
    return this.summarize(advanceDays(this.s, Math.max(1, Math.min(days, 366)), undefined, { stopAtDeadline: true }));
  }

  advanceToNextMatchday(): AdvanceSummary {
    this.assertActive();
    this.assertNoDeadline();
    return this.summarize(advanceToNextMatchday(this.s, undefined, { stopAtDeadline: true }));
  }

  /** Plays on day by day until something needs you (see `advanceUntilEvent`). */
  advanceUntilEvent(): AdvanceSummary {
    this.assertActive();
    this.assertNoDeadline();
    return this.summarize(advanceUntilEvent(this.s));
  }

  // ── Deadline day ──

  getDeadline(): DeadlineView | null {
    const dl = this.s.deadline;
    if (!dl) return null;
    return {
      date: dl.date,
      hour: dl.hour,
      feed: [...dl.feed].reverse(),
      open: this.s.deals.filter((d) => d.stage === 'negotiating').map((d) => this.dealView(d)),
      feePremium: DEADLINE_FEE_PREMIUM,
    };
  }

  /** Lets deadline-day hours pass (time stands still on the calendar until midnight). */
  passDeadlineHours(hours: number): AdvanceSummary {
    this.assertActive();
    if (!this.s.deadline) throw new ScoutingError('It is not deadline day.');
    return this.summarize(this.hoursPassed(() => passDeadlineHours(this.s, Math.max(1, Math.min(hours, 15)))));
  }

  /** Plays out the rest of deadline day to midnight, then the calendar day itself. */
  finishDeadline(): AdvanceSummary {
    this.assertActive();
    const s = this.s;
    if (!s.deadline) throw new ScoutingError('It is not deadline day.');
    const newsBefore = s.counters.news;
    closeDeadline(s);
    const day = advanceDays(s, 1);
    return this.summarize({ ...day, news: s.news.filter((n) => n.id >= newsBefore) });
  }

  /**
   * A meeting's day has been spent; until time moves on for another reason, you're still with them, so the
   * next pitch or chat with the same person is part of the same meeting (no extra day or fee).
   */
  private stillInMeeting(id: string) {
    const sc = this.s.scout;
    if (sc && !this.s.careerOver) sc.lastMet[id] = this.s.date;
  }

  /** An action that takes no time: the world doesn't move. */
  private noTime(): AdvanceResult {
    return this.hoursPassed(() => {});
  }

  /** An action on deadline day takes hours, not days. */
  private hoursPassed(fn: () => void): AdvanceResult {
    const s = this.s;
    const newsBefore = s.counters.news;
    fn();
    return { from: s.date, to: s.date, matchesPlayed: 0, news: s.news.filter((n) => n.id >= newsBefore), seasonRolledOver: false };
  }

  /** Only pitches, meetings, trips and the hour controls work on deadline day. */
  private assertNoDeadline() {
    if (this.s.deadline) throw new ScoutingError('It is deadline day: finish it before moving on (or let the hours run).');
  }

  /** Moves time for an action: a number of days, or one hour on deadline day. */
  private spend(days: number): AdvanceResult {
    if (this.s.deadline) return this.hoursPassed(() => passDeadlineHours(this.s, DEADLINE_ACTION_HOURS * Math.max(1, days)));
    return advanceDays(this.s, days);
  }

  // ── Scouting reports ──

  getReportDraft(playerId: PlayerId): ReportDraft | null {
    const s = this.s;
    const p = s.players[playerId];
    if (!p) return null;
    const f = fog(s, p);
    const roles = [p.naturalPosition, ...POSITIONS.filter((x) => x !== p.naturalPosition && (p.positions[x] ?? 0) >= 0.75)];
    const existing = openReport(s, p.id);
    const read = reportFromEstimate(s, p.id)!;
    return {
      allowed: f.level >= REPORT_MIN_KNOWLEDGE,
      reason: f.level >= REPORT_MIN_KNOWLEDGE ? undefined : `Get your knowledge of him to ${REPORT_MIN_KNOWLEDGE} first (watch him, or meet him).`,
      knowledge: f.level,
      minKnowledge: REPORT_MIN_KNOWLEDGE,
      roles,
      suggestion: existing ? { role: existing.role, rating: existing.rating, potential: existing.potential, verdict: existing.verdict } : read,
      existing: existing && this.reportView(existing),
      verdicts: (Object.keys(VERDICT_LABEL) as Verdict[]).map((key) => ({ key, label: VERDICT_LABEL[key] })),
    };
  }

  getTrackRecord(): TrackRecordView {
    const s = this.s;
    return {
      ...trackRecord(s),
      minReviewed: RECORD_MIN_REVIEWED,
      trust: accuracyTrust(s),
      reports: s.reports.filter((r) => !r.voided).map((r) => this.reportView(r)),
    };
  }

  private reportView(r: ScoutReport): ReportView {
    const p = this.s.players[r.playerId];
    return {
      id: r.id,
      playerId: r.playerId,
      playerName: p ? `${p.firstName} ${p.lastName}` : 'Retired player',
      date: r.date,
      role: r.role,
      rating: r.rating,
      potential: r.potential,
      verdict: r.verdict,
      verdictLabel: VERDICT_LABEL[r.verdict],
      knowledge: r.knowledge,
      reviewOn: r.reviewOn,
      outcome: r.outcome && { truthThen: r.truthThen, ...r.outcome },
    };
  }

  // ── Wonderkid hunts ──

  getHunts(): HuntView[] {
    const s = this.s;
    return s.hunts.map((h) => {
      const place = huntPlace(s, h);
      const country = place ? s.countries[place.countryId]! : undefined;
      const opts = h.status === 'active' && place ? huntOptions(s, h) : undefined;
      const known = h.status !== 'active' || h.stage === 3;
      const dest = opts?.visit.destination;
      return {
        id: h.id,
        status: h.status,
        stage: h.stage,
        position: h.position,
        age: h.age,
        startedOn: h.startedOn,
        expiresOn: h.expiresOn,
        daysLeft: Math.max(0, h.expiresOn - s.date),
        clues: [...h.clues].reverse(),
        area: {
          country: { id: place?.countryId ?? s.scout!.homeCountry, name: country?.name ?? 'Unknown' },
          region: place && (h.stage >= 1 || known) ? s.regions[place.regionId]!.name : undefined,
          city: place && (h.stage >= 2 || known) ? { id: place.cityId, name: s.cities[place.cityId]!.name } : undefined,
        },
        rivals: h.rivals.flatMap((hr) => {
          const r = s.rivals.find((x) => x.id === hr.rivalId);
          if (!r) return [];
          const band = hr.progress >= 1 ? 'found him' : hr.progress >= 0.7 ? 'closing in' : hr.progress >= 0.35 ? 'on the trail' : 'behind';
          return [{ id: r.id, name: `${r.firstName} ${r.lastName}`, portraitSeed: r.portraitSeed, nationalityId: r.nationality, band } as const];
        }),
        options: opts && {
          calls: opts.calls,
          visit: { ...opts.visit, destination: dest ? { id: dest, name: s.cities[dest]!.name } : undefined },
        },
        player: known && place ? { id: place.player.id, name: `${place.player.firstName} ${place.player.lastName}`, club: badge(place.club) } : undefined,
        winner: (() => {
          const r = s.rivals.find((x) => x.id === h.winnerId);
          return r ? `${r.firstName} ${r.lastName}` : undefined;
        })(),
      };
    });
  }

  /** Work a hunt's trail: phone contacts (anywhere) or ask around in person (in the area). */
  huntAction(huntId: number, method: HuntMethod): { result: { success: boolean; text: string }; advance: AdvanceSummary } {
    this.assertActive();
    this.assertNoDeadline();
    const r = huntAction(this.s, huntId, method);
    return { result: { success: r.success, text: r.text }, advance: this.summarize(advanceDays(this.s, r.days)) };
  }

  // ── Your agency ──

  getAgency(): AgencyView {
    const s = this.s;
    const sc = s.scout!;
    const check = agencyCheck(s);
    const ag = s.agency;
    const year = s.season.year;
    const staffView = (a: (typeof s.assistants)[number]) => ({
      id: a.id,
      name: `${a.firstName} ${a.lastName}`,
      skill: a.skill,
      wage: a.wage,
      portraitSeed: a.portraitSeed,
      nationalityId: a.nationality,
      officeId: a.officeId,
      onTask: !!a.task,
      leads: a.leads ?? 0,
      maxLeads: MAX_LEADS,
      canTakeBriefs: a.skill >= DELEGATE_SKILL,
      takesBriefs: !a.skipBriefs,
      working: (() => {
        const m = a.job?.missionId !== undefined ? s.missions.find((x) => x.id === a.job!.missionId) : undefined;
        const md = a.job?.mandateId !== undefined ? s.mandates.find((x) => x.id === a.job!.mandateId) : undefined;
        if (m) return `${m.position} brief for ${s.clubs[m.clubId]!.name}`;
        if (md) {
          const p = s.players[md.playerId];
          return `Selling ${p ? `${p.firstName} ${p.lastName}` : 'a player'}`;
        }
        return a.analysis ? `Studying ${s.clubs[a.analysis.clubId]!.name}` : undefined;
      })(),
    });
    const countryName = (id: string) => s.countries[id as keyof typeof s.countries]!.name;
    const base = (officeId: number, countryId: (typeof sc)['homeCountry'], cityId: (typeof sc)['homeCity'], rent: number, openedOn: GameDate) => {
      const deals = (ag?.deals ?? []).filter((d) => d.date >= makeDate(year, 7, 1) && s.clubs[d.clubId]?.countryId === countryId);
      return {
        officeId,
        hq: officeId === HQ,
        country: { id: countryId, name: countryName(countryId) },
        cityName: s.cities[cityId]!.name,
        rent: usd(rent),
        openedOn,
        staff: s.assistants.filter((a) => a.officeId === officeId).map(staffView),
        dealsThisSeason: deals.length,
        contestedBy: agenciesIn(s, countryId).map((x) => x.name),
        earnedThisSeason: usd(deals.reduce((n, d) => n + d.cut, 0)),
      };
    };
    const used = sc.employment.mode === 'freelance' ? sc.employment.clients.length : 0;
    const homes = new Set([sc.homeCountry, ...(ag?.offices.map((o) => o.countryId) ?? [])]);
    const clubsBy = new Map<string, number>();
    for (const c of Object.values(s.clubs)) clubsBy.set(c.countryId, (clubsBy.get(c.countryId) ?? 0) + 1);
    const totals = s.ledgerTotals[year] ?? {};
    return {
      check: { ok: check.ok, reason: check.reason },
      requirements: { reputation: AGENCY_REP, cost: usd(FOUNDING_COST), yourReputation: sc.reputation, money: sc.money },
      maxOffices: MAX_OFFICES,
      clients: { used, capacity: clientCapacity(s) },
      staff: { used: ownStaff(s).length, capacity: staffCapacity(s) },
      agency: ag && {
        name: ag.name,
        shortName: ag.shortName,
        logo: ag.logo,
        foundedOn: ag.foundedOn,
        brokered: ag.brokered,
        earned: ag.earned,
        weeklyUpkeep: hqUpkeep(s),
        monthlyRent: usd(ag.offices.reduce((n, o) => n + o.rent, 0)),
        season: { label: seasonLabel(year), cuts: usd(totals['agency-cut'] ?? 0), costs: usd(totals.agency ?? 0) },
        bases: [base(HQ, sc.homeCountry, sc.homeCity, 0, ag.foundedOn), ...ag.offices.map((o) => base(o.id, o.countryId, o.cityId, o.rent, o.openedOn))],
        unplaced: s.assistants.filter((a) => a.officeId === undefined).map(staffView),
        log: (ag.log ?? []).slice(0, 30).map((e) => ({ date: e.date, kind: e.kind, text: e.text })),
        rivals: (s.rivalAgencies ?? []).map((x) => ({
          id: x.id,
          name: x.name,
          shortName: x.shortName,
          color: x.color,
          countries: x.countries.map((id) => ({ id, name: countryName(id), shared: homes.has(id) })),
          strength: Math.round(x.strength),
          dealsThisSeason: x.recent.filter((d) => d >= makeDate(year, 7, 1)).length,
          hired: x.hired,
        })),
        staffBriefs: s.missions.filter((m) => m.status === 'active' && s.assistants.some((a) => a.job?.missionId === m.id)).length,
        untouchedBriefs: s.missions.filter(
          (m) =>
            m.status === 'active' &&
            !s.assistants.some((a) => a.job?.missionId === m.id) &&
            !s.deals.some((d) => d.clubId === m.clubId && d.position === m.position && (d.stage === 'negotiating' || d.stage === 'agreed')),
        ).length,
        deals: ag.deals.slice(0, 20).map((d) => {
          const p = s.players[d.playerId];
          const a = s.assistants.find((x) => x.id === d.assistantId);
          return {
            date: d.date,
            playerId: d.playerId,
            playerName: p ? `${p.firstName} ${p.lastName}` : 'Retired player',
            club: badge(s.clubs[d.clubId]!),
            by: a ? `${a.firstName} ${a.lastName}` : 'A former assistant',
            fee: d.fee,
            cut: d.cut,
          };
        }),
      },
      openable: [...clubsBy.entries()]
        .filter(([id]) => !homes.has(id as (typeof sc)['homeCountry']))
        .map(([id, clubs]) => {
          const cid = id as (typeof sc)['homeCountry'];
          const c = s.countries[cid]!;
          return { id: cid, name: c.name, continent: s.continents[c.continentId]!.name, clubs, setup: officeSetupCost(s, cid), rent: officeRent(s, cid), market: sc.regionKnowledge[cid] ?? 0 };
        })
        .sort((a, b) => b.clubs - a.clubs),
    };
  }

  /** Match a rival agency's offer to one of your staff. */
  matchOffer(assistantId: number): void {
    this.assertActive();
    matchOffer(this.s, assistantId);
  }

  /** Let a staffer take a rival agency's offer. */
  releaseToRival(assistantId: number): void {
    this.assertActive();
    releaseToRival(this.s, assistantId);
  }

  /** Let an office staffer pick up untouched briefs on his own, or not. */
  setStaffTakesBriefs(assistantId: number, on: boolean): void {
    this.assertActive();
    const a = this.s.assistants.find((x) => x.id === assistantId);
    if (!a) throw new ScoutingError('No such assistant.');
    a.skipBriefs = on ? undefined : true;
  }

  foundAgency(args: { name: string; shortName?: string; logo: AgencyLogo }): void {
    this.assertActive();
    foundAgency(this.s, args);
  }

  // ── Academies ──

  getAcademy(): AcademyView {
    const s = this.s;
    const sc = s.scout!;
    const a = s.academy ?? { sponsorships: [] };
    const e = sc.employment;
    const known = new Set<ClubId>([...(e.mode === 'freelance' ? e.clients : [e.clubId]), ...a.sponsorships.map((x) => x.clubId)]);
    for (const c of Object.values(s.clubs)) if ((sc.relationships[c.headCoachId] ?? 0) >= 25) known.add(c.id);
    return {
      unlocked: isUnlocked(s, 'academy'),
      unlockReputation: SPONSOR_REP,
      hasAgency: !!s.agency,
      sponsorships: a.sponsorships.map((x) => ({ club: badge(s.clubs[x.clubId]!), since: x.since, fee: x.fee })),
      maxSponsorships: maxSponsorships(s),
      candidates: [...known]
        .filter((id) => !isSponsor(s, id))
        .map((id) => {
          const c = sponsorCheck(s, id);
          return { club: badge(s.clubs[id]!), fee: c.fee, trust: clubTrust(s, id), ok: c.ok, reason: c.reason };
        })
        .sort((x, y) => y.trust - x.trust)
        .slice(0, 12),
      nextIntake: nextIntake(s.date),
    };
  }

  sponsorAcademy(clubId: ClubId): void {
    this.assertActive();
    sponsorAcademy(this.s, clubId);
  }

  stopSponsoring(clubId: ClubId): void {
    this.assertActive();
    stopSponsoring(this.s, clubId);
  }

  openOffice(countryId: CountryId): void {
    this.assertActive();
    openOffice(this.s, countryId);
  }

  closeOffice(officeId: number): void {
    this.assertActive();
    closeOffice(this.s, officeId);
  }

  placeAssistant(assistantId: number, officeId: number | null): void {
    this.assertActive();
    placeAssistant(this.s, assistantId, officeId);
  }

  // ── Career end ──

  /** Your career so far (or as it ended): numbers, best find, stars, trophies and the final score. */
  getCareerSummary(): CareerSummary {
    return careerSummary(this.s);
  }

  /** Retire: the career ends today. */
  retire(): CareerSummary {
    retire(this.s);
    return careerSummary(this.s);
  }

  // ── Goals, awards & specialties ──

  getGoals(): GoalsView {
    const s = this.s;
    const year = s.season.year;
    const view = (o: Objective): ObjectiveView => ({
      id: o.id,
      title: o.title,
      kind: o.kind,
      target: o.target,
      progress: objectiveProgress(s, o),
      unit: o.kind === 'profit' ? 'money' : o.kind === 'reputation' ? 'reputation' : 'count',
      start: o.start,
      status: o.status,
      doneOn: o.doneOn,
      reward: o.reward,
      atSeasonEnd: o.kind === 'profit',
    });
    const pastSeasons = [...new Set(s.objectives.filter((o) => o.season < year).map((o) => o.season))].sort((a, b) => b - a);
    const review = s.seasonReviews[s.seasonReviews.length - 1];
    const EFFECT: Record<string, string> = {
      continent: 'More invitations and job offers from clubs there, and coaches sign off its players more readily.',
      position: 'Clubs ask for you by name with missions at these positions, and coaches sign off more readily.',
      youth: 'Clubs that develop young players seek you out, and coaches sign off your young players more readily.',
      free: 'Coaches sign off your free agents more readily.',
    };
    return {
      season: year,
      seasonLabel: seasonLabel(year),
      objectives: s.objectives.filter((o) => o.season === year).map(view),
      past: pastSeasons.map((season) => ({
        season,
        label: seasonLabel(season),
        items: s.objectives.filter((o) => o.season === season).map((o) => ({ title: o.title, status: o.status })),
      })),
      trophies: [...s.trophies].reverse().map((t) => {
        const p = t.playerId ? s.players[t.playerId] : undefined;
        const club = t.clubId ? s.clubs[t.clubId] : undefined;
        return { ...t, club: club ? badge(club) : undefined, playerName: p ? `${p.firstName} ${p.lastName}` : undefined };
      }),
      specialties: specialtyProgress(s).map(({ continentId: _c, group: _g, ...sp }) => ({ ...sp, effect: EFFECT[sp.kind]! })),
      placements: s.placements.length,
      rules: SPECIALTY_RULES,
      lastAwards: review?.awards?.length ? { label: seasonLabel(review.season), awards: review.awards } : undefined,
    };
  }

  /** Trophies won since the last call (each returned once, for the reveal). */
  takeTrophies(): TrophyView[] {
    const s = this.s;
    const ids = new Set(s.pendingTrophies ?? []);
    s.pendingTrophies = [];
    return s.trophies
      .filter((t) => ids.has(t.id))
      .map((t) => {
        const p = t.playerId ? s.players[t.playerId] : undefined;
        const club = t.clubId ? s.clubs[t.clubId] : undefined;
        return { ...t, club: club ? badge(club) : undefined, playerName: p ? `${p.firstName} ${p.lastName}` : undefined };
      });
  }

  /** Your work on the map and every club you've worked with. */
  getLegacy(): LegacyView {
    const s = this.s;
    const sc = s.scout!;
    const RANK: Record<PlacementForm, number> = { star: 5, good: 4, ok: 3, poor: 2, bench: 1, gone: 0 };
    const pins = new Map<string, PlacementPinView>();
    for (const pl of s.placements) {
      const club = s.clubs[pl.clubId];
      if (!club) continue;
      const p = s.players[pl.playerId];
      const here = !!p && !pl.endedOn && p.clubId === pl.clubId;
      const apps = here ? p.stats.apps : 0;
      const avg = here && apps ? p.stats.ratingSum / apps : undefined;
      const form: PlacementForm = !here
        ? 'gone'
        : apps < 3
          ? 'bench'
          : avg! >= 7.3
            ? 'star'
            : avg! >= 6.8
              ? 'good'
              : avg! >= 6.3
                ? 'ok'
                : 'poor';
      const city = s.cities[club.cityId]!;
      const pin =
        pins.get(city.id) ??
        ({ cityId: city.id, cityName: city.name, countryName: s.countries[city.countryId]!.name, lat: city.lat, lon: city.lon, form: 'gone', players: [] } as PlacementPinView);
      pin.players.push({
        playerId: pl.playerId,
        name: p ? `${p.firstName} ${p.lastName}` : 'Retired player',
        club: badge(club),
        signedOn: pl.signedOn,
        form,
        apps,
        avg: avg === undefined ? undefined : Math.round(avg * 100) / 100,
      });
      if (RANK[form] > RANK[pin.form]) pin.form = form;
      pins.set(city.id, pin);
    }
    const wall = new Map<string, WallClubView>();
    const touch = (clubId: string, role: WallClubView['roles'][number]) => {
      const club = s.clubs[clubId as keyof typeof s.clubs];
      if (!club) return;
      const w = wall.get(club.id) ?? {
        club: badge(club),
        cityName: s.cities[club.cityId]!.name,
        countryName: s.countries[club.countryId]!.name,
        placements: 0,
        roles: [],
      };
      if (!w.roles.includes(role)) w.roles.push(role);
      if (role === 'placed') w.placements++;
      wall.set(club.id, w);
    };
    if (sc.employment.mode === 'fulltime') touch(sc.employment.clubId, 'employer');
    else for (const id of sc.employment.clients) touch(id, 'client');
    for (const [id, r] of Object.entries(sc.clubRecord)) if ((r.missionsDone ?? 0) > 0) touch(id, 'missions');
    for (const pl of s.placements) touch(pl.clubId, 'placed');
    const ORDER = ['employer', 'client', 'placed', 'missions'];
    const walled = [...wall.values()].map((w) => ({ ...w, roles: [...w.roles].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)) }));
    walled.sort((a, b) => b.placements - a.placements || a.club.tier - b.club.tier || a.club.name.localeCompare(b.club.name));
    const pinList = [...pins.values()].sort((a, b) => Math.min(...a.players.map((x) => x.signedOn)) - Math.min(...b.players.map((x) => x.signedOn)));
    return {
      pins: pinList,
      wall: walled,
      countries: new Set(pinList.map((p) => p.countryName)).size,
      placements: s.placements.length,
    };
  }

  // ── Season reviews ──

  getSeasonReviews(): SeasonReviewView[] {
    const s = this.s;
    return [...s.seasonReviews].reverse().map((r) => ({
      ...r,
      label: seasonLabel(r.season),
      rows: Object.entries(r.byKind)
        .map(([kind, amount]) => ({ kind, label: LEDGER_LABELS[kind] ?? kind, amount: amount ?? 0 }))
        .sort((a, b) => b.amount - a.amount),
      players: r.players.map((p) => ({
        ...p,
        club: badge(s.clubs[p.clubId]!),
        portraitSeed: s.players[p.playerId]?.portraitSeed ?? 0,
        nationalityId: s.players[p.playerId]?.nationality ?? s.scout!.homeCountry,
      })),
    }));
  }

  /** Marks the latest review as read. */
  dismissSeasonReview(): void {
    this.s.pendingReview = undefined;
  }

  private summarize(r: AdvanceResult): AdvanceSummary {
    const s = this.s;
    const dealEvents: DealEventView[] = s.pendingDealEvents.map((e) => {
      const p = s.players[e.playerId];
      const deal = s.deals.find((d) => d.id === e.dealId);
      return {
        dealId: e.dealId,
        kind: e.kind,
        text: e.text,
        player: p
          ? {
              id: p.id,
              name: `${p.firstName} ${p.lastName}`,
              portraitSeed: p.portraitSeed,
              nationalityId: p.nationality,
              age: ageOn(p.birthDate, s.date),
              position: p.naturalPosition,
            }
          : { id: e.playerId, name: 'Retired player', portraitSeed: 0, nationalityId: s.scout!.homeCountry, age: 0, position: 'CM' },
        club: badge(s.clubs[e.clubId]!),
        fee: deal?.fee ?? usd(0),
      };
    });
    s.pendingDealEvents = [];
    const payouts: PayoutView[] = s.pendingPayouts.map((e) => {
      const p = s.players[e.playerId];
      return {
        player: {
          id: e.playerId,
          name: p ? `${p.firstName} ${p.lastName}` : 'Player',
          portraitSeed: p?.portraitSeed ?? 0,
          nationalityId: p?.nationality ?? s.scout!.homeCountry,
        },
        club: badge(s.clubs[e.clubId]!),
        opponent: badge(s.clubs[e.opponentId]!),
        home: e.home,
        score: e.score,
        position: e.position,
        items: e.items,
        total: e.total,
      };
    });
    s.pendingPayouts = [];
    return { ...r, clock: this.getClock(), dealEvents, payouts, careerOver: s.careerOver };
  }

  /** After bankruptcy nothing more can happen in this world. */
  private assertActive() {
    if (this.s.careerOver) throw new Error(`Your career is over: ${this.s.careerOver.reason}`);
  }

  getFinances(): FinancesView {
    const s = this.s;
    const sc = s.scout!;
    const rows = (totals: Partial<Record<string, number>>) =>
      Object.entries(totals)
        .filter(([, v]) => v)
        .map(([kind, amount]) => ({ kind, label: LEDGER_LABELS[kind] ?? kind, amount: amount ?? 0 }))
        .sort((a, b) => b.amount - a.amount);
    const career: Record<string, number> = {};
    for (const season of Object.values(s.ledgerTotals)) for (const [k, v] of Object.entries(season)) career[k] = (career[k] ?? 0) + (v ?? 0);
    return {
      money: sc.money,
      debt: sc.brokeSince !== undefined ? { since: sc.brokeSince, daysLeft: Math.max(0, BANKRUPTCY_DAYS - (s.date - sc.brokeSince)) } : undefined,
      seasonLabel: seasonLabel(s.season.year),
      season: rows(s.ledgerTotals[s.season.year] ?? {}),
      career: rows(career),
      history: [...s.balanceHistory, { date: s.date, money: sc.money }],
      ledger: s.ledger.slice(0, 200),
      placements: [...s.placements].reverse().map((pl) => this.placementView(pl)),
      rates: { mode: 'freelance', matchMultiplier: 2 },
      overheads: (() => {
        const t = taxFor(s, s.season.year);
        return { livingWeekly: weeklyLiving(s), taxRate: t.rate, taxProfit: t.profit, taxEstimate: t.bill, taxDay: taxDay(s.season.year) };
      })(),
    };
  }

  private placementView(pl: Placement): PlacementView {
    const s = this.s;
    const p = s.players[pl.playerId];
    const e = earningsByKind(pl.earnings);
    return {
      id: pl.id,
      player: p
        ? { id: p.id, name: `${p.firstName} ${p.lastName}`, portraitSeed: p.portraitSeed, nationalityId: p.nationality, age: ageOn(p.birthDate, s.date) }
        : null,
      club: badge(s.clubs[pl.clubId]!),
      position: pl.position,
      signedOn: pl.signedOn,
      expiresOn: pl.expiresOn,
      fee: pl.fee,
      bonus: pl.bonus,
      prospect: pl.prospect,
      open: pl.open,
      earnings: e,
      matchTotal: usd(Object.values(e).reduce((a, b) => a + b, 0)),
      active: !pl.endedOn,
      endReason: pl.endReason,
      stats: p && !pl.endedOn ? statLine(p.stats) : undefined,
      story: (() => {
        const f = placementForm(pl);
        const here = !pl.endedOn && p?.clubId === pl.clubId;
        return {
          share: f.share,
          rating: f.rating,
          games: f.games,
          mood: here ? moodOf(pl.morale ?? START_MORALE) : undefined,
          verdict: latestVerdict(pl),
          settlingDays: here && p && isSettling(p, s.date) ? p.settling!.until - s.date : undefined,
          canVisit: here && !!p && visitCheck(s, p).ok && ((pl.morale ?? START_MORALE) < 90 || isSettling(p, s.date)),
        };
      })(),
    };
  }

  // ── Scouting commands ──

  createCareer(setup: CareerSetup): ScoutView {
    createCareer(this.s, setup);
    ensureSeasonEvents(this.s);
    ensurePredictions(this.s);
    return this.getScout()!;
  }

  // ── Scouting events ──

  getEvents(): ScoutingEventView[] {
    const s = this.s;
    return (s.events ?? [])
      .filter((e) => e.season === s.season.year)
      .map((e) => ({
        id: e.id,
        kind: e.kind,
        label: eventLabel(e.kind),
        name: e.name,
        city: { id: e.cityId, name: s.cities[e.cityId]!.name },
        countryName: s.countries[e.countryId]!.name,
        start: e.start,
        end: eventEnd(e),
        days: e.days,
        ticket: e.ticket,
        size: e.size,
        status: eventStatus(s, e),
        daysAway: Math.max(0, e.start - s.date),
        canAttend: attendCheck(s, e),
        here: s.scout?.location === e.cityId,
        attendDays: Math.max(1, eventEnd(e) - Math.max(s.date, e.start) + 1),
        seen: e.seen?.flatMap((id) => {
          const p = s.players[id];
          return p ? [{ ...this.playerRow(p), inPool: !!s.pool[id] }] : [];
        }),
      }));
  }

  /** Spend the rest of the event there: everyone you see becomes better known. */
  attendEvent(id: number): { event: ScoutingEventView; advance: AdvanceSummary } {
    this.assertActive();
    this.assertNoDeadline();
    const r = attendEvent(this.s, id);
    const advance = this.summarize(this.spend(r.days));
    return { event: this.getEvents().find((e) => e.id === id)!, advance };
  }

  addAllToPool(playerIds: PlayerId[]): void {
    for (const id of playerIds) this.addToPool(id);
  }

  estimateSearch(filters: SearchFilters): SearchEstimateView {
    return estimateSearch(this.s, filters);
  }

  /** Pays, spends the search's days (the world keeps playing), then returns what was found. */
  runSearch(filters: SearchFilters): { search: SearchView; advance: AdvanceSummary } {
    this.assertActive();
    this.assertNoDeadline();
    const record = startSearch(this.s, filters);
    const advance = this.summarize(advanceDays(this.s, record.days));
    completeSearch(this.s, record);
    return { search: this.getSearch(record.id)!, advance };
  }

  /** Ask the head coach in person what he needs. Takes a day; he may say no, and remember it. */
  askCoach(clubId: ClubId): { told: boolean; message: string; advance: AdvanceSummary } {
    this.assertActive();
    this.assertNoDeadline();
    const r = askCoach(this.s, clubId);
    return { ...r, advance: this.summarize(advanceDays(this.s, 1)) };
  }

  /** Call a player you know at the club: his part of the pitch. Free, no time. */
  askPlayer(playerId: PlayerId): string {
    this.assertActive();
    return askPlayer(this.s, playerId);
  }

  buyInsider(clubId: ClubId): string {
    this.assertActive();
    return buyInsider(this.s, clubId);
  }

  sendAnalyst(clubId: ClubId, assistantId: number): void {
    this.assertActive();
    sendAnalyst(this.s, clubId, assistantId);
  }

  setDataService(countryId: CountryId, on: boolean): void {
    this.assertActive();
    toggleData(this.s, countryId, on);
  }

  /** Trade reads with a rival who works for the club. */
  swapWithRival(clubId: ClubId, rivalId: number): string {
    this.assertActive();
    return swapWithRival(this.s, clubId, rivalId);
  }

  /** Study a club's squad from afar: a few days of work, free, as good as what you know of their players. */
  studyClub(clubId: ClubId): { before: number; after: number; days: number; advance: AdvanceSummary } {
    this.assertActive();
    this.assertNoDeadline();
    const r = studyClub(this.s, clubId);
    return { ...r, advance: this.summarize(advanceDays(this.s, r.days)) };
  }

  /** A day of footage for more knowledge, or a catch-up (no time) once footage has told you all it can. */
  watchVideo(playerId: PlayerId): { cost: number; before: number; after: number; catchUp: boolean; advance: AdvanceSummary } {
    this.assertActive();
    this.assertNoDeadline();
    const r = watchVideo(this.s, playerId);
    return { ...r, advance: this.summarize(advanceDays(this.s, r.catchUp ? 0 : 1)) };
  }

  addToPool(playerId: PlayerId): void {
    if (this.s.players[playerId] && !this.s.pool[playerId]) this.s.pool[playerId] = { addedOn: this.s.date, source: 'manual', starred: false };
  }

  removeFromPool(playerId: PlayerId): void {
    delete this.s.pool[playerId];
  }

  setStarred(playerId: PlayerId, starred: boolean): void {
    const entry = this.s.pool[playerId];
    if (entry) entry.starred = starred;
  }

  // ── Travel & fieldwork ──

  quoteTravel(cityId: CityId): TravelQuoteView {
    const s = this.s;
    const q = quoteTravel(s, cityId);
    const from = s.cities[q.from]!;
    const to = s.cities[q.to]!;
    return {
      to: { id: to.id, name: to.name, countryName: s.countries[to.countryId]!.name, lat: to.lat, lon: to.lon },
      from: { id: from.id, name: from.name, lat: from.lat, lon: from.lon },
      band: q.band,
      distanceKm: q.distanceKm,
      cost: q.cost,
      days: q.days,
      nightly: q.nightly,
      affordable: q.affordable,
    };
  }

  /** Pays and travels; the world keeps playing during the journey. */
  travel(cityId: CityId): { quote: TravelQuoteView; advance: AdvanceSummary } {
    this.assertActive();
    const quote = this.quoteTravel(cityId);
    const q = startTravel(this.s, cityId);
    return { quote, advance: this.summarize(this.spend(q.days)) };
  }

  /** The player's next match you could attend, with both squads to choose who to watch closely. */
  getMatchDay(playerId: PlayerId): MatchDayView | null {
    const s = this.s;
    const p = s.players[playerId];
    if (!p) return null;
    const opt = nextLiveOption(s, p);
    if (!opt) return null;
    const f = opt.fixture;
    const squad = (clubId: ClubId) => {
      const club = s.clubs[clubId]!;
      return {
        club: badge(club),
        players: club.squad
          .map((id) => this.matchDayPlayer(s.players[id]!))
          .sort((a, b) => POSITIONS.indexOf(a.position) - POSITIONS.indexOf(b.position) || estimate(b.ovr) - estimate(a.ovr)),
      };
    };
    return {
      targetId: playerId,
      fixture: { id: f.id, date: f.date, leagueName: s.leagues[f.leagueId]!.name, home: badge(s.clubs[f.homeId]!), away: badge(s.clubs[f.awayId]!) },
      venue: { id: opt.venue, name: s.cities[opt.venue]!.name },
      daysAway: opt.daysAway,
      ticket: opt.ticket,
      hotel: usd(nightlyCost(s, opt.venue) * opt.daysAway),
      inPlace: s.scout?.location === opt.venue,
      maxFocus: MAX_FOCUS,
      squads: [squad(f.homeId), squad(f.awayId)],
    };
  }

  private matchDayPlayer(p: Player): MatchDayPlayer {
    const s = this.s;
    const f = fog(s, p);
    return {
      id: p.id,
      name: `${p.firstName} ${p.lastName}`,
      position: p.naturalPosition,
      age: ageOn(p.birthDate, s.date),
      ovr: f.ovr,
      known: f.level,
      inPool: !!s.pool[p.id],
      portraitSeed: p.portraitSeed,
      nationalityId: p.nationality,
    };
  }

  /** Attend the player's next match in person, watching up to three players closely. */
  attendMatch(playerId: PlayerId, focus: PlayerId[]): { match: AttendedMatchView; advance: AdvanceSummary } {
    this.assertActive();
    this.assertNoDeadline();
    const s = this.s;
    const peek = nextLiveOption(s, s.players[playerId]!);
    if (peek) validateFocus(s, peek.fixture, focus);
    const opt = startLiveScouting(s, playerId);
    const ids = validateFocus(s, opt.fixture, focus);
    const lines: PlayerMatchLine[] = [];
    const clubs = new Set([opt.fixture.homeId, opt.fixture.awayId]);
    const advance = this.summarize(
      advanceDays(s, opt.daysAway, (ls, date) => {
        if (date === opt.fixture.date) for (const l of ls) if (clubs.has(l.clubId)) lines.push(l);
      }),
    );
    const fixture = s.fixtures[opt.fixture.leagueId]!.find((x) => x.id === opt.fixture.id)!;
    const m = writeAttendedMatch(s, fixture, lines, ids);
    return {
      advance,
      match: {
        home: badge(s.clubs[fixture.homeId]!),
        away: badge(s.clubs[fixture.awayId]!),
        homeGoals: m.homeGoals,
        awayGoals: m.awayGoals,
        events: m.events.map((e) => ({ ...e, attributeLabel: e.attribute ? ATTRIBUTE_LABEL[e.attribute] : undefined })),
        focus: m.focus.map((o) => {
          const p = s.players[o.playerId]!;
          const ranges = attributeRanges(s, p);
          return {
            ...o,
            player: { ...this.matchDayPlayer(p), club: badge(s.clubs[p.clubId!]!) },
            seen: o.seen.map((x) => ({
              attribute: x.attribute,
              label: ATTRIBUTE_LABEL[x.attribute],
              before: x.before,
              after: x.after,
              range: ranges[x.attribute],
            })),
          };
        }),
        others: m.others,
      },
    };
  }

  meet(target: MeetTarget): { result: MeetingResult; advance: AdvanceSummary } {
    this.assertActive();
    const sameDay = metToday(this.s, target.id);
    const coachClub = target.kind === 'official' ? this.s.officials[target.id]?.clubId : undefined;
    const standingBefore = coachClub ? clubTrust(this.s, coachClub) : 0;
    const raw = meet(this.s, target);
    // Meeting a coach: report the change in your standing with his club (what the game shows).
    const result = coachClub ? { ...raw, before: standingBefore, after: clubTrust(this.s, coachClub) } : raw;
    const advance = sameDay ? this.noTime() : this.spend(1);
    this.stillInMeeting(target.id);
    return { result, advance: this.summarize(advance) };
  }

  // ── Career ──

  getCareer(): CareerView {
    const s = this.s;
    const sc = s.scout!;
    const e = sc.employment;
    const badgeCity = (id: ClubId) => ({ ...badge(s.clubs[id]!), cityName: s.cities[s.clubs[id]!.cityId]!.name });
    const known = new Set<ClubId>([...(Object.keys(sc.clubRecord) as ClubId[]), ...(e.mode === 'freelance' ? e.clients : [e.clubId])]);
    for (const c of Object.values(s.clubs)) if ((sc.relationships[c.headCoachId] ?? 0) > 0) known.add(c.id);
    const mClients = mentorClients(s);
    for (const id of mClients) known.add(id);
    const statusOf = (id: ClubId) =>
      (e.mode === 'fulltime' ? (e.clubId === id ? 'employer' : 'none') : e.clients.includes(id) ? 'client' : mClients.includes(id) ? 'mentor' : 'none') as
        'employer' | 'client' | 'mentor' | 'none';
    const mentor = mentorOf(s);
    const earned = (s.placements ?? []).reduce((n, p) => n + p.bonus + earningsTotal(p.earnings), 0);
    const verdicts = s.placements.map(latestVerdict);
    return {
      press: this.pressView(),
      players: [...s.placements].reverse().map((pl) => this.placementView(pl)),
      record: { hits: verdicts.filter((v) => v === 'hit').length, solid: verdicts.filter((v) => v === 'solid').length, flops: verdicts.filter((v) => v === 'flop').length },
      name: sc.name,
      backgroundLabel: BACKGROUNDS[sc.background].label,
      difficulty: sc.difficulty,
      reputation: sc.reputation,
      skills: sc.skills,
      perks: BACKGROUNDS[sc.background].perks,
      markets: Object.entries(sc.regionKnowledge)
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([id, level]) => ({ countryId: id as CountryId, name: s.countries[id as CountryId]!.name, level })),
      homeCity: s.cities[sc.homeCity]!.name,
      employment:
        e.mode === 'freelance'
          ? { mode: 'freelance', slots: clientCapacity(s), clients: e.clients.map((id) => {
                const y = clientReview(s, id);
                return {
                  ...badgeCity(id),
                  trust: clubTrust(s, id),
                  retainer: retainerOf(s, id),
                  review: {
                    outlook: y.outlook,
                    score: y.score,
                    bar: y.bar,
                    warnedOn: y.warnedOn,
                    grace: y.grace,
                    reviewOn: y.reviewOn,
                    deals: y.signings + y.sales,
                    briefs: y.briefsDone,
                    failed: y.briefsFailed,
                    hits: y.hits,
                    flops: y.flops,
                    rival: y.rival && { name: y.rival.name, score: y.rival.score, signings: y.rival.signings },
                    behind: y.behind,
                  },
                };
              }),
            }
          : {
              mode: 'fulltime',
              club: badgeCity(e.clubId),
              title: e.title,
              salary: e.salary,
              since: e.since,
              until: e.until,
              leavingOn: e.leavingOn,
              expenseCover: EXPENSE_COVER[s.clubs[e.clubId]!.tier],
              bonuses: seasonBonusTerms(),
              terms: `${TERMS[e.terms?.focus ?? 'standard'].label} terms${e.terms?.extended ? ', extended' : ''}${bonusMult(s) !== 1 ? ` (bonuses ×${bonusMult(s)})` : ''} · a sacking pays up to ${e.terms?.extended ? 'a year' : 'six months'} of salary`,
              trust: clubTrust(s, e.clubId),
              windowPlan: (() => {
                const wp = s.windowPlan;
                if (!wp || wp.clubId !== e.clubId) return undefined;
                return {
                  closes: wp.closes,
                  budget: wp.budget,
                  bonus: usd(Math.round((e.salary * WINDOW_BONUS * bonusMult(s)) / 100) * 100),
                  buys: wp.buys.map((b) => ({ position: b.position, done: !!b.done })),
                  sells: wp.sells.map((x) => {
                    const p = s.players[x.playerId];
                    return { player: { id: x.playerId, name: p ? `${p.firstName} ${p.lastName}` : 'a player' }, done: !!x.done };
                  }),
                  result: wp.result,
                };
              })(),
            },
      offers: s.offers.map((o) => {
        const c = s.clubs[o.clubId]!;
        return {
          id: o.id,
          kind: o.kind,
          title: o.title,
          salary: o.salary,
          seasons: o.seasons,
          expiresOn: o.expiresOn,
          renewal: o.renewal,
          club: { ...badge(c), cityName: s.cities[c.cityId]!.name, countryName: s.countries[c.countryId]!.name, leagueName: s.leagues[c.leagueId]!.name },
          expenseCover: EXPENSE_COVER[c.tier],
          bonuses: o.kind === 'fulltime' ? seasonBonusTerms() : undefined,
          terms:
            o.kind === 'fulltime'
              ? (Object.keys(TERMS) as ContractTerms['focus'][]).map((focus) => ({
                  focus,
                  label: TERMS[focus].label,
                  blurb: TERMS[focus].blurb,
                  salary: salaryUnder(o.salary!, { focus }),
                  extendedSalary: salaryUnder(o.salary!, { focus, extended: true }),
                }))
              : undefined,
          signingPct: SIGNING_PCT.fulltime,
          trust: clubTrust(s, c.id),
        };
      }),
      mentor:
        mentor && sc.mentor
          ? {
              id: mentor.id,
              name: rivalName(mentor),
              portraitSeed: mentor.portraitSeed,
              nationalityId: mentor.nationality,
              reputation: Math.round(mentor.reputation),
              signings: mentor.record.signings,
              clients: mClients.map((id) => ({ ...badge(s.clubs[id]!), trust: clubTrust(s, id) })),
              since: sc.mentor.since,
              termEndsOn: addDays(sc.mentor.since, MENTOR_TERM_DAYS),
              earlyLeave: s.date - sc.mentor.since < MENTOR_TERM_DAYS,
              cutPct: Math.round(MENTOR_CUT * 100),
              taken: sc.mentor.taken,
              phoneTrust: MENTOR_PHONE_TRUST,
              normalPhoneTrust: REMOTE_PITCH_TRUST,
              standingFloor: MENTOR_STANDING,
            }
          : undefined,
      clubs: [...known]
        .map((id) => {
          const r = clubRecord(sc, id);
          return {
            club: badgeCity(id),
            trust: clubTrust(s, id),
            signings: r.signings,
            weakPitches: r.weakPitches,
            status: statusOf(id),
          };
        })
        .sort((a, b) => b.trust - a.trust),
      milestones: [
        { reputation: 5, label: 'Tier-5 jobs · meet anyone at tier 4–5 clubs' },
        { reputation: 15, label: 'Tier-2 coaches · tier-4 jobs' },
        { reputation: AGREEMENT_GATE[3], label: 'Tier-3 clients' },
        { reputation: 30, label: 'Elite coaches · tier-3 jobs · 3 client slots' },
        { reputation: AGREEMENT_GATE[2], label: 'Tier-2 clients · tier-2 jobs · 4 client slots' },
        { reputation: 70, label: 'Elite jobs · 5 client slots' },
        { reputation: AGREEMENT_GATE[1], label: 'Elite clients' },
        { reputation: 85, label: 'Head of Recruitment at an elite club' },
      ].map((m) => ({ ...m, reached: sc.reputation >= m.reputation })),
      stats: { signings: s.placements.length, placementsActive: s.placements.filter((p) => !p.endedOn).length, earned },
    };
  }

  acceptOffer(offerId: number, terms?: ContractTerms): CareerView {
    this.assertActive();
    acceptOffer(this.s, offerId, terms);
    return this.getCareer();
  }

  declineOffer(offerId: number): void {
    declineOffer(this.s, offerId);
  }

  /** Go it alone. Inside a year his clubs think less of you. */
  leaveMentor(): { message: string } {
    this.assertActive();
    return { message: leaveMentor(this.s) };
  }

  resign(): CareerView {
    this.assertActive();
    resign(this.s);
    return this.getCareer();
  }

  dropClient(clubId: ClubId): void {
    dropClient(this.s, clubId);
  }

  /** In person: ask the Head Coach to take you on as a freelance scout (1 day). */
  proposeAgreement(clubId: ClubId): { accepted: boolean; reason: string; advance: AdvanceSummary } {
    this.assertActive();
    this.assertNoDeadline();
    const coach = this.s.clubs[clubId]?.headCoachId;
    const sameDay = !!coach && metToday(this.s, coach);
    const r = proposeAgreement(this.s, clubId);
    const advance = sameDay ? this.noTime() : advanceDays(this.s, 1);
    if (coach) this.stillInMeeting(coach);
    return { ...r, advance: this.summarize(advance) };
  }

  // ── Missions ──

  getMissions(): MissionView[] {
    const s = this.s;
    return [...s.missions].reverse().map((m) => {
      const club = s.clubs[m.clubId]!;
      const deal = m.dealId !== undefined ? s.deals.find((d) => d.id === m.dealId) : undefined;
      const p = deal ? s.players[deal.playerId] : undefined;
      return {
        id: m.id,
        club: { ...badge(club), cityName: s.cities[club.cityId]!.name, countryId: club.countryId },
        position: m.position,
        requirements: describeRequirements(m.requirements, m.position, s),
        raw: m.requirements,
        brief: m.brief,
        status: m.status,
        postedOn: m.postedOn,
        acceptBy: m.acceptBy,
        weeks: m.weeks,
        deadline: m.deadline,
        daysLeft: m.deadline !== undefined && m.status === 'active' ? Math.max(0, m.deadline - s.date) : undefined,
        overtime: inOvertime(s, m) || undefined,
        reward: m.reward,
        resolvedOn: m.resolvedOn,
        completedBy: p ? `${p.firstName} ${p.lastName}` : undefined,
        recommendations: this.missionRecommendations(m),
        delegatedTo: (() => {
          const a = s.assistants.find((x) => x.job?.missionId === m.id);
          return a && { id: a.id, name: `${a.firstName} ${a.lastName}` };
        })(),
        delegates:
          m.status === 'active' && staffAvailable(s)
            ? s.assistants.map((a) => {
                const c = delegateCheck(s, a, m);
                return { id: a.id, name: `${a.firstName} ${a.lastName}`, skill: a.skill, ok: c.ok, reason: c.reason };
              })
            : [],
        delegateCutPct: Math.round(STAFF_CUT * 100),
        negotiation: negotiationOptions(s, m),
        preferences: m.preferences && {
          maxWage: m.preferences.maxWage,
          keyAttributes: m.preferences.keyAttributes.map((k) => ({ ...k, label: ATTRIBUTE_LABEL[k.attribute] })),
          idealAge: m.preferences.idealAge,
          discussedOn: m.preferences.discussedOn,
        },
      };
    });
  }

  // ── Freelance market ──

  getMarket(): MarketView {
    const s = this.s;
    const sc = s.scout;
    const mandates: MandateView[] = [...s.mandates].reverse().map((m) => {
      const club = s.clubs[m.clubId]!;
      const p = s.players[m.playerId];
      const deal = m.dealId !== undefined ? s.deals.find((d) => d.id === m.dealId) : undefined;
      const f = p ? fog(s, p) : undefined;
      return {
        id: m.id,
        club: { ...badge(club), cityName: s.cities[club.cityId]!.name, countryId: club.countryId },
        player:
          p && f
            ? {
                id: p.id,
                name: `${p.firstName} ${p.lastName}`,
                age: ageOn(p.birthDate, s.date),
                position: p.naturalPosition,
                portraitSeed: p.portraitSeed,
                nationalityId: p.nationality,
                ovr: f.ovr,
                value: p.value,
              }
            : { id: m.playerId, name: 'Retired player', age: 0, position: 'CM', portraitSeed: 0, nationalityId: club.countryId, ovr: [0, 0], value: usd(0) },
        askingFee: m.askingFee,
        commissionPct: m.commissionPct,
        commission: mandateCommission(s, m, m.askingFee),
        reason: m.reason,
        status: m.status,
        postedOn: m.postedOn,
        acceptBy: m.acceptBy,
        weeks: m.weeks,
        deadline: m.deadline,
        daysLeft: m.deadline !== undefined && m.status === 'active' ? Math.max(0, m.deadline - s.date) : undefined,
        overtime:
          (m.status === 'active' &&
            m.deadline !== undefined &&
            s.date > m.deadline &&
            s.deals.some((d) => d.mandateId === m.id && d.stage === 'negotiating')) ||
          undefined,
        resolvedOn: m.resolvedOn,
        note: m.note,
        soldTo: deal ? s.clubs[deal.clubId]?.name : undefined,
        deals: s.deals
          .filter((d) => d.mandateId === m.id && s.clubs[d.clubId])
          .map((d) => ({ dealId: d.id, club: badge(s.clubs[d.clubId]!), stage: d.stage, fee: d.fee })),
        delegatedTo: (() => {
          const a = s.assistants.find((x) => x.job?.mandateId === m.id);
          return a && { id: a.id, name: `${a.firstName} ${a.lastName}` };
        })(),
        delegates:
          m.status === 'active' && staffAvailable(s)
            ? s.assistants.map((a) => {
                const c = delegateSaleCheck(s, a, m);
                return { id: a.id, name: `${a.firstName} ${a.lastName}`, skill: a.skill, ok: c.ok, reason: c.reason };
              })
            : [],
        delegateCutPct: Math.round(STAFF_CUT * 100),
        report: m.report && {
          ...m.report,
          precision: club.tier <= 2 ? 'tight' : club.tier === 3 ? 'fair' : 'rough',
          standing: clubTrust(s, club.id),
        },
      };
    });
    const represented = (sc?.represented ?? []).flatMap((id) => {
      const p = s.players[id];
      if (!p) return [];
      const f = fog(s, p);
      return [
        {
          id: p.id,
          name: `${p.firstName} ${p.lastName}`,
          age: ageOn(p.birthDate, s.date),
          position: p.naturalPosition,
          portraitSeed: p.portraitSeed,
          nationalityId: p.nationality,
          ovr: f.ovr,
          potential: f.potential,
          prodigy: f.prodigy,
          deals: s.deals.filter((d) => d.playerId === p.id && (d.stage === 'negotiating' || d.stage === 'agreed')).length,
        },
      ];
    });
    return {
      freelance: sc?.employment.mode === 'freelance',
      employer: sc?.employment.mode === 'fulltime' ? s.clubs[sc.employment.clubId]!.name : undefined,
      mandates, represented, maxRepresented: MAX_REPRESENTED, representRapport: REPRESENT_RAPPORT };
  }

  acceptMandate(id: number): void {
    this.assertActive();
    acceptMandate(this.s, id);
  }

  declineMandate(id: number): void {
    declineMandate(this.s, id);
  }

  represent(playerId: PlayerId): void {
    this.assertActive();
    represent(this.s, playerId);
  }

  stopRepresenting(playerId: PlayerId): void {
    stopRepresenting(this.s, playerId);
  }

  // ── Onboarding ──

  /** The Getting started checklist: your first steps as a scout, ticked off as you go. */
  getOnboarding(): OnboardingView {
    const s = this.s;
    const sc = s.scout!;
    const homeRegion = s.cities[sc.homeCity]!.regionId;
    const regionName = s.regions[homeRegion]?.name ?? 'your region';
    // Clubs near home whose coach will see you and could become a client: your region first, then your country.
    const homeCountry = s.cities[sc.homeCity]!.countryId;
    const candidates = Object.values(s.clubs).filter(
      (c) => c.countryId === homeCountry && sc.reputation >= AGREEMENT_GATE[c.tier] && meetingInfo(s, { kind: 'official', id: c.headCoachId }).allowed,
    );
    const inRegion = candidates.filter((c) => s.cities[c.cityId]!.regionId === homeRegion);
    const meetClubs = (inRegion.length ? inRegion : candidates).map((c) => c.id);
    return {
      dismissed: !!sc.onboardingDismissed,
      steps: [
        {
          id: 'meet',
          label: 'Meet a Head Coach',
          hint: meetClubs.length
            ? `Go opens a random club near you whose Head Coach will see you (click again for another). Travel there and meet him. Clubs in ${regionName} are day trips, with no hotel bills.`
            : `Open a club near you (clubs in ${regionName} are day trips, with no hotel bills), travel there and meet the coach.`,
          done: Object.values(s.clubs).some((c) => (sc.relationships[c.headCoachId] ?? 0) > 0),
          screen: 'world',
          clubIds: meetClubs.length ? meetClubs : undefined,
        },
        {
          id: 'client',
          label: 'Win your first client',
          hint: `Once the coach knows you (standing ${AGREEMENT_MIN_STANDING}+), propose a scouting agreement on the club page. Clubs may also invite you.`,
          done: sc.employment.mode === 'fulltime' || sc.employment.clients.length > 0,
          screen: 'career',
        },
        {
          id: 'search',
          label: 'Run a search',
          hint: "On your client's page, click a position under Recruitment needs: it searches for players who beat their average there. Region searches are cheapest.",
          done: s.searches.length > 0,
          screen: 'search',
        },
        {
          id: 'pitch',
          label: 'Recommend a player',
          hint: 'Pick someone whose estimate clears the bar and pitch him to the Head Coach in person. Meeting the coach first makes a yes likelier.',
          done: s.deals.length > 0,
          screen: 'deals',
        },
        {
          id: 'sign',
          label: 'Get a player signed',
          hint: 'Deals complete in a transfer window. Then he pays you a signing bonus and a bonus every time he plays, until his first contract ends.',
          done: s.placements.length > 0,
          screen: 'finances',
        },
      ],
    };
  }

  dismissOnboarding(): void {
    if (this.s.scout) this.s.scout.onboardingDismissed = true;
  }

  // ── Global search ──

  private searchIndex?: { players: Map<PlayerId, string> };

  /** Names are public: find players, clubs, leagues, countries and cities by name (accents ignored). */
  searchEverything(query: string, limit = 6): GlobalSearchResults {
    const s = this.s;
    const q = fold(query.trim());
    const empty = { players: [], clubs: [], leagues: [], countries: [], cities: [] };
    if (q.length < 2) return empty;
    // Rank: whole-name prefix, then word prefix, then anywhere.
    const rank = (name: string) => {
      const n = fold(name);
      if (n.startsWith(q)) return 3;
      if (n.split(/[\s'-]+/).some((w) => w.startsWith(q))) return 2;
      return n.includes(q) ? 1 : 0;
    };
    const top = <T>(items: T[], name: (x: T) => string, tie: (a: T, b: T) => number) =>
      items
        .map((x) => ({ x, r: rank(name(x)) }))
        .filter((e) => e.r > 0)
        .sort((a, b) => b.r - a.r || tie(a.x, b.x))
        .slice(0, limit)
        .map((e) => e.x);
    if (!this.searchIndex || this.searchIndex.players.size !== Object.keys(s.players).length)
      this.searchIndex = { players: new Map(Object.values(s.players).map((p) => [p.id, fold(`${p.firstName} ${p.lastName}`)])) };
    const hits: { p: Player; r: number }[] = [];
    for (const [id, n] of this.searchIndex.players) {
      const r = n.startsWith(q) ? 3 : n.includes(` ${q}`) ? 2 : n.includes(q) ? 1 : 0;
      const p = r && s.players[id];
      if (p) hits.push({ p, r });
    }
    hits.sort((a, b) => Number(!!s.pool[b.p.id]) - Number(!!s.pool[a.p.id]) || b.r - a.r || b.p.value - a.p.value);
    const clubsInCity = new Map<string, Club[]>();
    for (const c of Object.values(s.clubs)) clubsInCity.set(c.cityId, [...(clubsInCity.get(c.cityId) ?? []), c]);
    return {
      players: hits.slice(0, limit).map(({ p }) => ({
        id: p.id,
        name: `${p.firstName} ${p.lastName}`,
        age: ageOn(p.birthDate, s.date),
        position: p.naturalPosition,
        club: p.clubId ? badge(s.clubs[p.clubId]!) : undefined,
        value: p.value,
        inPool: !!s.pool[p.id],
      })),
      clubs: top(
        Object.values(s.clubs),
        (c) => c.name,
        (a, b) => a.tier - b.tier,
      ).map((c) => ({
        club: badge(c),
        cityName: s.cities[c.cityId]!.name,
        leagueName: s.leagues[c.leagueId]!.name,
      })),
      leagues: top(
        Object.values(s.leagues),
        (l) => l.name,
        (a, b) => a.level - b.level,
      ).map((l) => ({
        id: l.id,
        name: l.name,
        countryId: l.countryId,
        countryName: s.countries[l.countryId]!.name,
      })),
      countries: top(
        Object.values(s.countries),
        (c) => c.name,
        (a, b) => a.name.localeCompare(b.name),
      ).map((c) => ({
        id: c.id,
        name: c.name,
        continentName: s.continents[c.continentId]!.name,
      })),
      cities: top(
        Object.values(s.cities),
        (c) => c.name,
        (a, b) => (clubsInCity.get(b.id)?.length ?? 0) - (clubsInCity.get(a.id)?.length ?? 0),
      ).map((c) => {
        const here = clubsInCity.get(c.id) ?? [];
        return {
          id: c.id,
          name: c.name,
          countryId: c.countryId,
          countryName: s.countries[c.countryId]!.name,
          clubs: here.length,
          clubId: here.length === 1 ? here[0]!.id : undefined,
        };
      }),
    };
  }

  // ── Staff ──

  /** What an idle staffer can be sent out to do (besides scanning a region), and the bases he can work from. */
  private sendOutOptions(a: (typeof this.s.assistants)[number]): NonNullable<AssistantView['sendOut']> {
    const s = this.s;
    const e = s.scout!.employment;
    const playerName = (id: string) => {
      const p = s.players[id as keyof typeof s.players];
      return p ? `${p.firstName} ${p.lastName}` : 'a player';
    };
    const briefs = [
      ...s.missions
        .filter((m) => m.status === 'active' && !s.assistants.some((x) => x.job?.missionId === m.id))
        .map((m) => ({ kind: 'brief' as const, id: m.id, label: `${m.position} for ${s.clubs[m.clubId]!.name}`, ...delegateCheck(s, a, m) })),
      ...s.mandates
        .filter((m) => m.status === 'active' && !s.assistants.some((x) => x.job?.mandateId === m.id))
        .map((m) => ({ kind: 'sale' as const, id: m.id, label: `Sell ${playerName(m.playerId)} for ${s.clubs[m.clubId]!.name}`, ...delegateSaleCheck(s, a, m) })),
    ];
    const clubs = (e.mode === 'fulltime' ? [e.clubId] : e.clients).map((id) => ({ id, name: s.clubs[id]!.name, ...analysisCheck(s, a.id) }));
    const bases =
      s.agency && a.clubPaid === undefined
        ? [
            { id: HQ, label: 'Headquarters' },
            ...s.agency.offices.map((o) => ({ id: o.id, label: s.countries[o.countryId]!.name })),
          ]
        : [];
    return { briefs, clubs, bases, cutPct: Math.round(STAFF_CUT * 100) };
  }

  getStaff(): StaffView {
    const s = this.s;
    const sc = s.scout!;
    // Older saves (or a brand-new career) get their first job market on first look.
    if (!s.assistantMarket.length) refreshMarket(s, s.date);
    const country = (id: keyof typeof s.countries) => ({ id, name: s.countries[id]!.name });
    return {
      assistants: s.assistants.map((a) => {
        const t = a.task;
        const taskCountry =
          t &&
          (t.location.scope === 'country'
            ? t.location.id
            : t.location.scope === 'region'
              ? s.regions[t.location.id]!.countryId
              : s.cities[t.location.id]!.countryId);
        return {
          id: a.id,
          name: `${a.firstName} ${a.lastName}`,
          portraitSeed: a.portraitSeed,
          nationalityId: a.nationality,
          age: a.age,
          skill: a.skill,
          speciality: country(a.speciality),
          wage: a.wage,
          hiredOn: a.hiredOn,
          xp: a.xp,
          xpToLevel: 12,
          reports: a.reports,
          analysis: a.analysis && { club: s.clubs[a.analysis.clubId]?.name ?? 'a club', until: a.analysis.until },
          offer: a.offer && { agency: s.rivalAgencies?.find((x) => x.id === a.offer!.agencyId)?.name ?? 'A rival agency', wage: a.offer.wage, until: a.offer.until },
          clubPaid: a.clubPaid !== undefined ? s.clubs[a.clubPaid]?.name : undefined,
          office:
            a.officeId === undefined
              ? undefined
              : { id: a.officeId, label: a.officeId === HQ ? 'Headquarters' : (s.countries[officeCountry(s, a.officeId)!]?.name ?? '') },
          sendOut: a.task || a.job || a.analysis || a.officeId !== undefined ? undefined : this.sendOutOptions(a),
          task: t && {
            area: describeArea(s, t),
            scope: t.location.scope,
            positions: t.positions,
            age: t.age,
            maxValue: t.maxValue,
            weeks: t.weeks,
            endsOn: t.endsOn,
            daysLeft: Math.max(0, t.endsOn - s.date),
            found: t.found,
            weeklyExpenses: t.weeklyExpenses,
            local: taskCountry === a.speciality,
          },
          job: (() => {
            const j = a.job;
            if (!j) return undefined;
            const d = j.dealId !== undefined ? s.deals.find((x) => x.id === j.dealId) : undefined;
            const dp = d && s.players[d.playerId];
            const current = d && dp ? { player: `${dp.firstName} ${dp.lastName}`, club: s.clubs[d.clubId]?.name ?? '', stage: d.stage } : undefined;
            if (j.mandateId !== undefined) {
              const md = s.mandates.find((x) => x.id === j.mandateId);
              const p = md && s.players[md.playerId];
              if (!md || !p) return undefined;
              return {
                kind: 'sale' as const,
                mandateId: md.id,
                club: badge(s.clubs[md.clubId]!),
                position: p.naturalPosition,
                player: `${p.firstName} ${p.lastName}`,
                pitched: (j.triedClubs ?? []).length,
                maxPitches: MAX_DELEGATE_PITCHES,
                current,
                weeklyExpenses: j.weeklyExpenses,
              };
            }
            const m = s.missions.find((x) => x.id === j.missionId);
            if (!m) return undefined;
            return {
              kind: 'brief' as const,
              missionId: m.id,
              club: badge(s.clubs[m.clubId]!),
              position: m.position,
              pitched: j.tried.length,
              maxPitches: MAX_DELEGATE_PITCHES,
              current,
              weeklyExpenses: j.weeklyExpenses,
            };
          })(),
        };
      }),
      market: s.assistantMarket.map((c) => ({
        id: c.id,
        name: `${c.firstName} ${c.lastName}`,
        portraitSeed: c.portraitSeed,
        nationalityId: c.nationality,
        age: c.age,
        skill: c.skill,
        speciality: country(c.speciality),
        wage: c.wage,
      })),
      limit: staffCapacity(s),
      ceiling: skillCeiling(sc.reputation),
      weeklyCost: usd(s.assistants.reduce((n, a) => n + (a.clubPaid === undefined ? a.wage : 0) + (a.task?.weeklyExpenses ?? 0), 0)),
      maxWeeks: MAX_TASK_WEEKS,
    };
  }

  estimateTask(assistantId: number, brief: AssistantBrief, weeks: number): TaskEstimateView {
    const s = this.s;
    const a = s.assistants.find((x) => x.id === assistantId)!;
    const weeklyExpenses = taskExpenses(s, a, brief);
    const country =
      brief.location.scope === 'country'
        ? brief.location.id
        : brief.location.scope === 'region'
          ? s.regions[brief.location.id]!.countryId
          : s.cities[brief.location.id]!.countryId;
    const f = {
      location: brief.location,
      positions: brief.positions,
      age: brief.age,
      value: brief.maxValue ? ([0, brief.maxValue] as [number, number]) : undefined,
      attributes: [],
      includeFreeAgents: true,
    };
    let matches = 0;
    for (const p of Object.values(s.players)) {
      if (s.pool[p.id] || !inLocation(s, p, f)) continue;
      if (brief.positions.length && !brief.positions.some((pos) => (p.positions[pos] ?? 0) >= 0.75)) continue;
      const age = ageOn(p.birthDate, s.date);
      if (brief.age && (age < brief.age[0] || age > brief.age[1])) continue;
      if (brief.maxValue !== undefined && p.value > brief.maxValue) continue;
      matches++;
    }
    return { weeklyExpenses, total: usd((a.wage + weeklyExpenses) * weeks), local: country === a.speciality, matches };
  }

  hireAssistant(candidateId: number): void {
    this.assertActive();
    hireAssistant(this.s, candidateId);
  }

  fireAssistant(id: number): void {
    fireAssistant(this.s, id);
  }

  assignTask(id: number, brief: AssistantBrief, weeks: number): void {
    this.assertActive();
    assignTask(this.s, id, brief, weeks);
  }

  recallAssistant(id: number): void {
    recallAssistant(this.s, id);
  }

  // ── Rivals ──

  getRivals(): RivalsView {
    const s = this.s;
    const sc = s.scout!;
    const yours = new Set<PlayerId>([...s.deals.filter((d) => d.stage === 'negotiating').map((d) => d.playerId), ...(Object.keys(s.pool) as PlayerId[])]);
    const myClients = new Set<ClubId>(sc.employment.mode === 'freelance' ? sc.employment.clients : [sc.employment.clubId]);
    const rivals = [...s.rivals]
      .sort((a, b) => b.reputation - a.reputation)
      .map((r) => {
        const chase = r.pursuit?.rumoured ? r.pursuit : undefined;
        const p = chase ? s.players[chase.playerId] : undefined;
        const homeClubs = r.employment.mode === 'fulltime' ? [r.employment.clubId] : r.employment.clients;
        return {
          id: r.id,
          name: `${r.firstName} ${r.lastName}`,
          portraitSeed: r.portraitSeed,
          nationalityId: r.nationality,
          reputation: Math.round(r.reputation),
          employer: r.employment.mode === 'fulltime' ? badge(s.clubs[r.employment.clubId]!) : undefined,
          clients: r.employment.mode === 'freelance' ? r.employment.clients.length : 0,
          signings: r.record.signings,
          steals: r.record.steals,
          chase:
            chase && p
              ? {
                  player: { id: p.id, name: `${p.firstName} ${p.lastName}` },
                  club: badge(s.clubs[chase.clubId]!),
                  advanced: chase.progress >= 0.7,
                  yours: yours.has(p.id),
                }
              : undefined,
          local: homeClubs.some((id) => s.clubs[id]?.countryId === sc.homeCountry) || r.nationality === sc.homeCountry,
          style: r.styleKnown ? RIVAL_STYLE_INFO[rivalStyle(s, r)] : undefined,
          atYourClients: (r.signed ?? []).filter((x) => myClients.has(x.clubId) && x.date >= s.date - 365).length,
          nemesis: isNemesis(s, r),
        };
      });
    return {
      you: { name: sc.name, reputation: Math.round(sc.reputation), rank: 1 + s.rivals.filter((r) => r.reputation > sc.reputation).length },
      rivals,
      nemesis: (() => {
        const r = nemesisOf(s);
        const n = sc.nemesis;
        const h = headToHead(s);
        if (!r || !n || !h) return undefined;
        const who = (id: number) => {
          const x = s.rivals.find((y) => y.id === id);
          return x ? `${x.firstName} ${x.lastName}` : 'A rival';
        };
        return {
          id: r.id,
          name: `${r.firstName} ${r.lastName}`,
          portraitSeed: r.portraitSeed,
          nationalityId: r.nationality,
          reputation: Math.round(r.reputation),
          style: RIVAL_STYLE_INFO[rivalStyle(s, r)],
          since: n.since,
          season: { label: seasonLabel(s.season.year), you: h.you, him: h.him, steals: h.steals, clientsTaken: h.clientsTaken, yourRep: h.yourRep, hisRep: h.hisRep },
          won: n.won,
          lost: n.lost,
          history: n.history,
          smears: (Object.keys(sc.smears ?? {}) as ClubId[]).flatMap((id) => {
            const m = activeSmear(s, id);
            return m ? [{ club: badge(s.clubs[id]!), by: who(m.rivalId), amount: m.amount, cleared: !!m.cleared, until: m.until }] : [];
          }),
        };
      })(),
      threats: rivals.filter((r) => r.chase?.yours).length,
    };
  }

  /** Home: what needs you, what is running, what is coming up, and how the season is going. */
  /**
   * Everything with a date on it, from a month back to a year ahead: transfer windows, the league season,
   * scouting events, and your own deadlines (briefs, selling requests, offers, deals, hunts, staff).
   */
  getCalendar(): CalendarView {
    const s = this.s;
    const entries: CalendarEntry[] = [];
    const add = (e: CalendarEntry) => entries.push(e);
    const { year } = toParts(s.date);
    const club = (id: ClubId) => s.clubs[id]!.shortName;
    const who = (id: PlayerId) => {
      const p = s.players[id];
      return p ? `${p.firstName} ${p.lastName}` : 'a player';
    };
    for (const y of [year - 1, year, year + 1]) {
      add({ key: `win-sum-${y}`, kind: 'window', start: makeDate(y, 7, 1), end: makeDate(y, 8, 31), label: 'Summer window', detail: 'Clubs can buy and sell.' });
      add({ key: `dd-sum-${y}`, kind: 'deadline-day', start: makeDate(y, 8, 31), label: 'Summer deadline day', detail: 'The window shuts at midnight.' });
      add({ key: `win-jan-${y}`, kind: 'window', start: makeDate(y, 1, 1), end: makeDate(y, 1, 31), label: 'January window', detail: 'Clubs can buy and sell.' });
      add({ key: `dd-jan-${y}`, kind: 'deadline-day', start: makeDate(y, 1, 31), label: 'January deadline day', detail: 'The window shuts at midnight.' });
      const w = seasonWindow(y);
      add({ key: `season-${y}`, kind: 'season', start: w.start, label: `League kick-off (${seasonLabel(y)})` });
      add({ key: `season-end-${y}`, kind: 'season', start: w.end, label: `Last day of the ${seasonLabel(y)} league season` });
      add({ key: `rollover-${y}`, kind: 'season', start: makeDate(y, 7, 1), label: 'New season: awards, goals and youth intakes' });
    }
    for (const t of s.tournaments ?? []) {
      add({ key: `tour-sq${t.id}`, kind: 'event', start: t.squadsOn, label: `${t.name}: squads named`, detail: 'Scout its players before they become famous', link: { screen: 'events' } });
      add({ key: `tour${t.id}`, kind: 'event', start: t.start, end: t.end, label: t.name, detail: `In ${s.countries[t.hostId]!.name}`, link: { screen: 'events' } });
    }
    for (const e of s.events ?? []) {
      const city = s.cities[e.cityId]!;
      add({
        key: `ev${e.id}`,
        kind: 'event',
        start: e.start,
        end: eventEnd(e),
        label: `${e.name}, ${city.name}`,
        detail: `${eventLabel(e.kind)} · about ${e.size} players · ticket ${formatUSD(e.ticket)}`,
        link: { screen: 'events' },
      });
    }
    for (const m of s.missions) {
      const c = club(m.clubId);
      if (m.status === 'offered') add({ key: `mo${m.id}`, kind: 'answer', start: m.acceptBy, label: `Answer ${c}'s ${m.position} brief`, detail: `Reward ${formatUSD(m.reward)}`, link: { screen: 'missions' } });
      if (m.status === 'active' && m.deadline !== undefined)
        add({ key: `md${m.id}`, kind: 'brief', start: m.deadline, label: `${c} ${m.position} brief due`, detail: `Reward ${formatUSD(m.reward)}`, link: { screen: 'missions' } });
    }
    for (const m of s.mandates) {
      const c = club(m.clubId);
      if (m.status === 'offered') add({ key: `so${m.id}`, kind: 'answer', start: m.acceptBy, label: `Answer ${c}: sell ${who(m.playerId)}`, link: { screen: 'missions' } });
      if (m.status === 'active' && m.deadline !== undefined)
        add({ key: `sd${m.id}`, kind: 'brief', start: m.deadline, label: `Sell ${who(m.playerId)} for ${c}`, detail: `Asking ${formatUSD(m.askingFee)}`, link: { screen: 'missions' } });
    }
    for (const o of s.offers)
      add({ key: `of${o.id}`, kind: 'answer', start: o.expiresOn, label: `Job offer from ${club(o.clubId)} expires`, link: { screen: 'career' } });
    for (const c of s.consultations ?? []) {
      if (!c.answer && !c.lapsed) add({ key: `co${c.id}`, kind: 'answer', start: c.answerBy, label: `${who(c.playerId)} wants your advice`, link: { screen: 'inbox' } });
      else if (c.answer && c.checkOn !== undefined && !c.resolvedOn)
        add({ key: `cc${c.id}`, kind: 'work', start: c.checkOn, label: `Verdict on your advice to ${who(c.playerId)}`, link: { screen: 'inbox' } });
    }
    for (const a of s.boardAsks ?? []) add({ key: `ba${a.id}`, kind: 'answer', start: a.answerBy, label: `${club(a.clubId)}'s president wants a coach`, link: { screen: 'inbox' } });
    for (const d of s.deals.filter((x) => x.stage === 'negotiating' && x.resolvesOn !== undefined))
      add({ key: `dl${d.id}`, kind: 'work', start: d.resolvesOn!, label: `${who(d.playerId)} → ${club(d.clubId)}: talks end`, link: { screen: 'deals' } });
    for (const h of s.hunts.filter((x) => x.status === 'active'))
      add({ key: `hu${h.id}`, kind: 'work', start: h.expiresOn, label: `Hunt goes cold: ${h.position}, ${h.age}`, link: { screen: 'hunts' } });
    for (const a of s.assistants)
      if (a.task) add({ key: `as${a.id}`, kind: 'work', start: a.task.endsOn, label: `${a.firstName} ${a.lastName} reports back`, link: { screen: 'staff' } });
    const job = s.scout?.employment;
    if (job?.mode === 'fulltime') add({ key: 'contract', kind: 'work', start: job.leavingOn ?? job.until, label: job.leavingOn ? `You leave ${club(job.clubId)}` : `Your contract at ${club(job.clubId)} ends`, link: { screen: 'career' } });

    const tax = taxFor(s, s.season.year);
    add({ key: `tax-${s.season.year}`, kind: 'work', start: taxDay(s.season.year), label: `Tax bill${tax.bill ? `, about ${formatUSD(tax.bill)} so far` : ''}`, detail: `${Math.round(tax.rate * 100)}% of the season's profit`, link: { screen: 'finances' } });
    if (s.scout?.employment.mode === 'freelance' && s.scout.employment.clients.length)
      add({ key: `reviews-${nextReview(s.date)}`, kind: 'work', start: nextReview(s.date), label: 'Clients review your year', detail: 'Each client looks back at your last year, and at any rival who brought them players', link: { screen: 'career' } });
    if (s.academy?.sponsorships.length)
      add({ key: `intake-${s.season.year}`, kind: 'work', start: nextIntake(s.date), label: 'Academy intake', detail: 'Sponsored intakes scouted for you', link: { screen: 'academy' } });
    const from = addDays(s.date, -45);
    const to = addDays(s.date, 400);
    return {
      today: s.date,
      entries: entries.filter((e) => (e.end ?? e.start) >= from && e.start <= to).sort((a, b) => a.start - b.start),
    };
  }

  /** This summer's international tournament (or the last one, just after it ends). */
  getTournament(): TournamentView | null {
    const s = this.s;
    const list = (s.tournaments ?? []).filter((t) => t.end >= addDays(s.date, -60)).sort((a, b) => a.start - b.start);
    const t = list.find((x) => !x.winner) ?? list[list.length - 1];
    if (!t) return null;
    const name = (c: CountryId) => s.countries[c]!.name;
    const yoursOf = (id: PlayerId): TournamentPlayerView['yours'] =>
      s.placements.some((pl) => pl.playerId === id && !pl.endedOn) ? 'placed' : s.pool[id] ? 'pool' : null;
    const playerView = (id: PlayerId): TournamentPlayerView | null => {
      const p = s.players[id];
      if (!p) return null;
      const l = t.lines[id];
      return {
        id,
        name: `${p.firstName} ${p.lastName}`,
        country: name(p.nationality),
        club: p.clubId ? s.clubs[p.clubId]!.name : undefined,
        apps: l?.apps ?? 0,
        goals: l?.goals ?? 0,
        avg: l?.apps ? Math.round((l.ratingSum / l.apps) * 10) / 10 : undefined,
        yours: yoursOf(id),
      };
    };
    const played = t.matches.some((m) => m.result);
    const rounds = ['r16', 'qf', 'sf', 'final'] as const;
    return {
      name: t.name,
      host: name(t.hostId),
      city: s.cities[t.cityId]!.name,
      start: t.start,
      end: t.end,
      squadsOn: t.squadsOn,
      status: t.winner ? 'done' : played ? 'on' : t.squads ? 'squads' : 'upcoming',
      winner: t.winner ? name(t.winner) : undefined,
      groups: t.groups.map((_, gi) => ({
        name: `Group ${String.fromCharCode(65 + gi)}`,
        rows: groupTable(t, gi).map((r, i) => ({
          country: name(r.id),
          played: t.matches.filter((m) => m.round === 'group' && m.group === gi && m.result && (m.home === r.id || m.away === r.id)).length,
          pts: r.pts,
          gd: r.gd,
          gf: r.gf,
          through: i < 2 && t.matches.some((m) => m.round !== 'group'),
        })),
      })),
      knockout: rounds
        .map((r) => ({
          round: ROUND_LABEL[r],
          matches: t.matches
            .filter((m) => m.round === r)
            .map((m) => ({
              home: name(m.home),
              away: name(m.away),
              score: m.result ? `${m.result.home}–${m.result.away}` : undefined,
              winner: m.result?.winner ? name(m.result.winner) : undefined,
              penalties: m.result?.penalties,
            })),
        }))
        .filter((r) => r.matches.length),
      yours: Object.values(t.squads ?? {})
        .flat()
        .filter((id) => yoursOf(id))
        .map(playerView)
        .filter((x): x is TournamentPlayerView => !!x),
      standouts: (t.standouts ?? []).map(playerView).filter((x): x is TournamentPlayerView => !!x),
    };
  }

  /** A club's needs as you know them, in the shape the screens use (unknown positions left out). */
  private knownNeeds(club: Club): (SlotNeed & { avgRange?: [number, number] })[] {
    return seenNeeds(this.s, club, squadNeeds(club.formation, this.squadOf(club))).map((n) => ({
      position: n.position,
      severity: n.severity,
      positionalAverage: n.average ? Math.round((n.average[0] + n.average[1]) / 2) : 0,
      avgRange: n.average,
      depth: n.depth ?? 0,
      starterOvr: 0,
    }));
  }

  getHome(): HomeView {
    const s = this.s;
    const sc = s.scout!;
    const scout = this.getScout()!;
    const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
    const needsYou: HomeItem[] = [];
    const inProgress: HomeItem[] = [];

    if (scout.debt)
      needsYou.push({
        key: 'debt',
        kind: 'debt',
        tone: 'urgent',
        title: `You're in debt: ${formatUSD(scout.money)}`,
        detail: `Bankrupt in ${plural(scout.debt.daysLeft, 'day')} unless you get back above $0.`,
        daysLeft: scout.debt.daysLeft,
        link: { screen: 'finances' },
      });

    const missions = this.getMissions();
    for (const m of missions.filter((x) => x.status === 'offered')) {
      const left = m.acceptBy - s.date;
      needsYou.push({
        key: `offer-m${m.id}`,
        kind: 'mission',
        tone: left <= 3 ? 'urgent' : 'action',
        title: `${m.club.name} want a ${m.position}`,
        detail: `New brief · reward ${formatUSD(m.reward)} · answer within ${plural(left, 'day')}`,
        daysLeft: left,
        club: m.club,
        link: { screen: 'missions' },
      });
    }
    for (const m of missions.filter((x) => x.status === 'active')) {
      const left = m.daysLeft ?? 0;
      const item: HomeItem = {
        key: `m${m.id}`,
        kind: 'mission',
        tone: left <= 14 && !m.recommendations.length ? 'urgent' : 'info',
        title: `${m.club.name}: ${m.position} brief`,
        detail: m.recommendations.length ? `${plural(m.recommendations.length, 'player')} put forward · ${formatUSD(m.reward)}` : `Nobody put forward yet · ${formatUSD(m.reward)}`,
        daysLeft: left,
        progress: m.deadline !== undefined ? Math.min(1, Math.max(0, 1 - left / (m.weeks * 7))) : undefined,
        club: m.club,
        link: { screen: 'missions' },
      };
      // A brief about to fail with nobody put forward needs you; otherwise it's running work.
      (item.tone === 'urgent' ? needsYou : inProgress).push(item);
    }
    if (scout.pendingMandates)
      needsYou.push({
        key: 'mandates',
        kind: 'mandate',
        tone: 'action',
        title: `${plural(scout.pendingMandates, 'club')} want${scout.pendingMandates === 1 ? 's' : ''} you to sell a player`,
        detail: 'Selling mandates waiting for your answer.',
        link: { screen: 'missions' },
      });
    if (scout.pendingOffers)
      needsYou.push({
        key: 'offers',
        kind: 'offer',
        tone: 'action',
        title: `${plural(scout.pendingOffers, 'job offer')} on the table`,
        detail: 'Clubs want to hire you full-time.',
        link: { screen: 'career' },
      });
    if (scout.rivalThreats)
      needsYou.push({
        key: 'rivals',
        kind: 'rival',
        tone: 'urgent',
        title: `Rivals are chasing ${plural(scout.rivalThreats, 'player')} of yours`,
        detail: 'Move first, or lose them.',
        link: { screen: 'rivals' },
      });
    if (scout.idleAssistants)
      needsYou.push({
        key: 'idle',
        kind: 'assistant',
        tone: 'action',
        title: `${plural(scout.idleAssistants, 'assistant')} with nothing to do`,
        detail: "You're paying their wages: give them an area to scout.",
        link: { screen: 'staff' },
      });
    const e = sc.employment;
    // A new coach at a club you work with: your standing there now rests on someone you may never have met.
    for (const id of e.mode === 'fulltime' ? [e.clubId] : e.clients) {
      const club = s.clubs[id]!;
      const coach = s.officials[club.headCoachId]!;
      if (coach.appointedOn === undefined || s.date - coach.appointedOn > 45 || (sc.relationships[coach.id] ?? 0) >= 15) continue;
      needsYou.push({
        key: `coach-${club.id}`,
        kind: 'coach',
        tone: 'action',
        title: `New coach at ${club.name}: meet ${coach.firstName} ${coach.lastName}`,
        detail: `Appointed ${formatDate(coach.appointedOn)}. Your standing at ${club.name}: ${clubTrust(s, club.id)}.`,
        club: badge(club),
        link: { screen: 'club', id: club.id },
      });
    }
    if (e.mode === 'freelance') {
      const slots = clientCapacity(s);
      if (e.clients.length < slots)
        needsYou.push({
          key: 'clients',
          kind: 'clients',
          tone: e.clients.length === 0 ? 'action' : 'info',
          title: e.clients.length === 0 ? 'No clients yet' : `Room for ${plural(slots - e.clients.length, 'more client')}`,
          detail: 'The Touchline lists clubs short of players with money to spend.',
          link: { screen: 'gazette' },
        });
    }
    for (const ev of this.getEvents().filter((x) => x.status === 'on' && !x.seen)) {
      const left = ev.end - s.date + 1;
      needsYou.push({
        key: `ev-on${ev.id}`,
        kind: 'event',
        tone: 'action',
        title: `On now: ${ev.name}`,
        detail: `${ev.label} in ${ev.city.name} · about ${ev.size} players · ${ev.here ? 'you are here' : 'travel there to attend'}`,
        daysLeft: left,
        link: { screen: 'events' },
      });
    }
    if (scout.unreadInbox)
      needsYou.push({
        key: 'inbox',
        kind: 'inbox',
        tone: 'info',
        title: `${plural(scout.unreadInbox, 'new message')}`,
        detail: 'In your inbox.',
        link: { screen: 'inbox' },
      });

    for (const d of this.getDeals().filter((x) => x.stage === 'negotiating' || x.stage === 'agreed')) {
      const left = d.resolvesOn !== undefined ? Math.max(0, d.resolvesOn - s.date) : undefined;
      inProgress.push({
        key: `d${d.id}`,
        kind: 'deal',
        tone: d.rivals.length ? 'urgent' : 'info',
        title: `${d.player?.name ?? 'Player'} → ${d.club.name}`,
        detail:
          d.stage === 'agreed'
            ? 'Agreed: completes when the window opens'
            : `Negotiating · ${formatUSD(d.fee)}${d.chance !== undefined ? ` · ${Math.round(d.chance * 100)}% to go through` : ''}${d.rivals.length ? ' · a rival is circling' : ''}`,
        daysLeft: left,
        club: d.club,
        link: { screen: 'deals' },
      });
    }
    // Clients unhappy with your year: their next quarterly review could end the agreement.
    if (s.scout!.employment.mode === 'freelance')
      for (const id of (s.scout!.employment as { clients: ClubId[] }).clients) {
        const y = clientReview(s, id);
        if (y.grace || (y.outlook !== 'leaving' && !(y.outlook === 'at-risk' && y.warnedOn === undefined))) continue;
        const club = s.clubs[id]!;
        const why = y.behind && y.rival ? `${y.rival.name} is doing better for them` : `${y.signings + y.sales} deals and ${y.briefsDone} briefs this year`;
        needsYou.push({
          key: `review${id}`,
          kind: 'clients',
          tone: y.outlook === 'leaving' ? 'urgent' : 'action',
          title: y.outlook === 'leaving' ? `${club.name} will drop you on ${formatDate(y.reviewOn)}` : `${club.name} will warn you on ${formatDate(y.reviewOn)}`,
          detail: `${why} · bring them a signing`,
          daysLeft: y.reviewOn - s.date,
          club: badge(club),
          link: { screen: 'club', id },
        });
      }
    // Players you placed who are unhappy: a visit can talk them round before they ask to leave.
    for (const pl of s.placements.filter((x) => !x.endedOn)) {
      const p = s.players[pl.playerId];
      if (!p || p.clubId !== pl.clubId) continue;
      const mood = moodOf(pl.morale ?? START_MORALE);
      if (mood === 'happy') continue;
      const club = s.clubs[pl.clubId]!;
      const f = placementForm(pl);
      needsYou.push({
        key: `mood${p.id}`,
        kind: 'placed',
        tone: mood === 'wants-out' ? 'urgent' : 'action',
        title: mood === 'wants-out' ? `${p.firstName} ${p.lastName} wants out of ${club.shortName}` : `${p.firstName} ${p.lastName} is restless at ${club.shortName}`,
        detail: `${Math.round(f.share * 100)}% of the minutes since he joined${visitCheck(s, p).ok ? ' · visit him to steady him' : ' · you saw him recently'}`,
        club: badge(club),
        link: { screen: 'player', id: p.id },
      });
    }
    // Players you placed who are still finding their feet abroad: a visit helps.
    for (const pl of s.placements.filter((x) => !x.endedOn)) {
      const p = s.players[pl.playerId];
      if (!p || p.clubId !== pl.clubId || !isSettling(p, s.date)) continue;
      const club = s.clubs[pl.clubId]!;
      const care = aftercareCheck(s, p);
      inProgress.push({
        key: `settle${p.id}`,
        kind: 'settling',
        tone: care.ok ? 'action' : 'info',
        title: `${p.firstName} ${p.lastName} is settling in at ${club.shortName}`,
        detail: `Playing about ${Math.round(settlePenalty(p, s.date) * 100)}% below himself${care.ok ? ' · a visit from you would help' : ''}`,
        daysLeft: p.settling!.until - s.date,
        club: badge(club),
        link: { screen: 'player', id: p.id },
      });
    }
    for (const h of this.getHunts().filter((x) => x.status === 'active')) {
      inProgress.push({
        key: `h${h.id}`,
        kind: 'hunt',
        tone: h.rivals.some((r) => r.band === 'closing in' || r.band === 'found him') ? 'urgent' : 'info',
        title: `Hunt: a ${h.age}-year-old ${h.position} in ${h.area.city?.name ?? h.area.region ?? h.area.country.name}`,
        detail: `${plural(h.clues.length, 'clue')}${h.rivals.length ? ` · ${plural(h.rivals.length, 'rival')} on the trail` : ''}`,
        daysLeft: h.daysLeft,
        progress: Math.min(1, Math.max(0, (s.date - h.startedOn) / Math.max(1, h.expiresOn - h.startedOn))),
        link: { screen: 'hunts' },
      });
    }
    for (const a of s.assistants) {
      if (a.job?.mandateId !== undefined) {
        const md = s.mandates.find((x) => x.id === a.job!.mandateId);
        const club = md && s.clubs[md.clubId];
        const p = md && s.players[md.playerId];
        if (md && club && p)
          inProgress.push({
            key: `j${a.id}`,
            kind: 'assistant',
            tone: 'info',
            title: `${a.firstName} ${a.lastName} selling ${p.firstName} ${p.lastName}`,
            detail:
              a.job.dealId !== undefined ? 'A buyer is in negotiations' : `Offered to ${(a.job.triedClubs ?? []).length} of ${MAX_DELEGATE_PITCHES} clubs`,
            daysLeft: md.deadline !== undefined ? Math.max(0, md.deadline - s.date) : undefined,
            club: badge(club),
            link: { screen: 'missions' },
          });
        continue;
      }
      if (a.job) {
        const m = s.missions.find((x) => x.id === a.job!.missionId);
        const club = m && s.clubs[m.clubId];
        if (m && club)
          inProgress.push({
            key: `j${a.id}`,
            kind: 'assistant',
            tone: 'info',
            title: `${a.firstName} ${a.lastName} on the ${club.shortName} ${m.position} brief`,
            detail: a.job.dealId !== undefined ? 'His pick is in negotiations' : `${a.job.tried.length} of ${MAX_DELEGATE_PITCHES} names put forward`,
            daysLeft: m.deadline !== undefined ? Math.max(0, m.deadline - s.date) : undefined,
            club: badge(club),
            link: { screen: 'missions' },
          });
        continue;
      }
      if (!a.task) continue;
      const left = Math.max(0, a.task.endsOn - s.date);
      inProgress.push({
        key: `a${a.id}`,
        kind: 'assistant',
        tone: 'info',
        title: `${a.firstName} ${a.lastName} scouting ${describeArea(s, a.task)}`,
        detail: `${plural(a.task.found, 'player')} found so far`,
        daysLeft: left,
        progress: Math.min(1, Math.max(0, (s.date - a.task.startedOn) / Math.max(1, a.task.endsOn - a.task.startedOn))),
        link: { screen: 'staff' },
      });
    }
    const pendingReports = (s.reports ?? []).filter((r) => !r.outcome && !r.voided);
    if (pendingReports.length) {
      const next = Math.min(...pendingReports.map((r) => r.date + REVIEW_DAYS));
      inProgress.push({
        key: 'reports',
        kind: 'report',
        tone: 'info',
        title: `${plural(pendingReports.length, 'report')} waiting for review`,
        detail: 'Each is checked a year after you wrote it.',
        daysLeft: Math.max(0, next - s.date),
        link: { screen: 'career' },
      });
    }
    const rankTone = { urgent: 0, action: 1, info: 2 } as const;
    needsYou.sort((a, b) => rankTone[a.tone] - rankTone[b.tone] || (a.daysLeft ?? 999) - (b.daysLeft ?? 999));
    inProgress.sort((a, b) => (a.daysLeft ?? 999) - (b.daysLeft ?? 999));

    // Calendar: windows, deadline days, the season, and brief deadlines in the next ~10 weeks.
    const { year } = toParts(s.date);
    const dates: { key: string; date: GameDate; label: string; link?: HomeView['upcoming'][number]['link'] }[] = [];
    for (const y of [year, year + 1]) {
      dates.push({ key: `jan-open-${y}`, date: makeDate(y, 1, 1), label: 'January window opens' });
      dates.push({ key: `jan-dd-${y}`, date: makeDate(y, 1, 31), label: 'January deadline day' });
      dates.push({ key: `sum-open-${y}`, date: makeDate(y, 7, 1), label: 'Summer window opens · new season' });
      dates.push({ key: `sum-dd-${y}`, date: makeDate(y, 8, 31), label: 'Summer deadline day' });
      const w = seasonWindow(y);
      dates.push({ key: `kick-${y}`, date: w.start, label: 'League kick-off' });
      dates.push({ key: `end-${y}`, date: w.end, label: 'Last day of the league season' });
    }
    for (const m of missions.filter((x) => x.status === 'active' && x.deadline !== undefined))
      dates.push({ key: `md${m.id}`, date: m.deadline!, label: `${m.club.shortName} ${m.position} brief due`, link: { screen: 'missions' } });
    const events = this.getEvents();
    for (const ev of events.filter((x) => x.status === 'upcoming'))
      dates.push({ key: `ev${ev.id}`, date: ev.start, label: `${ev.name} · ${ev.city.name}`, link: { screen: 'events' } });
    const upcoming = dates
      .filter((d) => d.date >= s.date && d.date - s.date <= 75)
      .sort((a, b) => a.date - b.date)
      .slice(0, 6)
      .map((d) => ({ ...d, daysAway: d.date - s.date }));

    const totals = s.ledgerTotals[s.season.year] ?? {};
    const earned = Object.values(totals).reduce((n, v) => n + Math.max(0, v ?? 0), 0) - Math.max(0, totals['starting-funds'] ?? 0);
    const spent = -Object.values(totals).reduce((n, v) => n + Math.min(0, v ?? 0), 0);
    const seasonStart = makeDate(s.season.year, 7, 1);
    return {
      needsYou,
      inProgress,
      upcoming,
      season: {
        label: seasonLabel(s.season.year),
        placements: s.placements.filter((p) => p.signedOn >= seasonStart).length,
        earned: usd(earned),
        spent: usd(spent),
        reputation: Math.round(sc.reputation),
        rank: 1 + s.rivals.filter((r) => r.reputation > sc.reputation).length,
        scouts: s.rivals.length + 1,
        goals: scout.goals,
        poolSize: scout.poolSize,
        work: e.mode === 'freelance' ? { mode: 'freelance', clients: e.clients.length, slots: clientCapacity(s) } : { mode: 'fulltime', club: badge(s.clubs[e.clubId]!) },
      },
    };
  }

  /**
   * The weekly needs magazine: what your clubs need, which other clubs at home are
   * short and can pay, what positions are in demand, and who in your pool fits.
   */
  getGazette(): GazetteView {
    const s = this.s;
    const sc = s.scout!;
    const e = sc.employment;
    const mine: ClubId[] = e.mode === 'fulltime' ? [e.clubId] : e.clients;
    const mineSet = new Set(mine);
    const openMissions = s.missions.filter((m) => m.status === 'offered' || m.status === 'active');
    const needsOf = (club: Club) => this.knownNeeds(club);
    const row = (club: Club, n: ReturnType<typeof squadNeeds>[number]): GazetteNeed => {
      const m = openMissions.find((x) => x.clubId === club.id && x.position === n.position);
      return {
        club: { ...badge(club), cityName: s.cities[club.cityId]!.name, leagueName: s.leagues[club.leagueId]!.name, countryId: club.countryId },
        position: n.position,
        severity: Math.round(n.severity * 100) / 100,
        average: n.positionalAverage,
        depth: n.depth,
        transferBudget: club.transferBudget,
        mission: m && { id: m.id, status: m.status as 'offered' | 'active', reward: m.reward },
      };
    };

    const yourClubs = mine
      .flatMap((id) => {
        const club = s.clubs[id]!;
        return needsOf(club)
          .filter((n) => n.severity >= 0.2)
          .map((n) => row(club, n));
      })
      .sort((a, b) => Number(!!b.mission) - Number(!!a.mission) || b.severity - a.severity)
      .slice(0, 8);

    // Home clubs outside your book: what the paper prints this week (urgent, with money, one per club).
    const home = Object.values(s.clubs).filter((c) => c.countryId === sc.homeCountry && !mineSet.has(c.id));
    const homeNeeds = home.map((club) => ({ club, needs: needsOf(club) }));
    // Full-time: a club that needs a position may be a buyer for one of your employer's players.
    const employer = e.mode === 'fulltime' ? s.clubs[e.clubId] : undefined;
    const forSale = new Set(s.mandates.filter((m) => m.clubId === employer?.id && (m.status === 'active' || m.status === 'offered')).map((m) => m.playerId));
    const yourFit = (pos: Position, bar: number): GazetteNeed['yourFit'] => {
      if (!employer) return undefined;
      const atPos = employer.squad
        .map((id) => s.players[id]!)
        .filter((p) => p.naturalPosition === pos && p.id !== employer.captainId)
        .map((p) => ({ p, est: estimate(fog(s, p).positions[pos]) }));
      const pick = atPos.find((x) => forSale.has(x.p.id)) ?? atPos.filter((x) => x.est >= bar).sort((a, b) => a.est - b.est)[0];
      return pick && { id: pick.p.id, name: `${pick.p.firstName} ${pick.p.lastName}`, sale: forSale.has(pick.p.id) };
    };
    const leads = pressLeads(s)
      .filter((i) => !mineSet.has(i.clubId))
      .flatMap((i) => {
        const club = s.clubs[i.clubId]!;
        // What you know of the need, if you know it; otherwise only what the paper says.
        const n = needsOf(club).find((x) => x.position === i.pos) ?? { position: i.pos, severity: 0.5, positionalAverage: 0, depth: 0 };
        return [
          {
            ...row(club, n as ReturnType<typeof squadNeeds>[number]),
            coach: clubTrust(s, club.id),
            rumour: i.rumour,
            circling: i.rivals?.length ?? 0,
            yourFit: yourFit(i.pos, n.positionalAverage + 1),
          },
        ];
      });

    const allNeeds = [...mine.map((id) => ({ club: s.clubs[id]!, needs: needsOf(s.clubs[id]!) })), ...homeNeeds];
    const byPos = new Map<Position, { clubs: number; urgent: number; lowestBar: number; topBudget: USD }>();
    for (const { club, needs } of allNeeds) {
      for (const n of needs) {
        if (n.severity < 0.2) continue;
        const d = byPos.get(n.position) ?? { clubs: 0, urgent: 0, lowestBar: 99, topBudget: usd(0) };
        d.clubs += 1;
        if (n.severity >= 0.45) d.urgent += 1;
        d.lowestBar = Math.min(d.lowestBar, (n.positionalAverage || 0) + 1);
        d.topBudget = usd(Math.max(d.topBudget, club.transferBudget));
        byPos.set(n.position, d);
      }
    }
    const demand = [...byPos.entries()]
      .map(([position, d]) => ({ position, ...d }))
      .sort((a, b) => b.clubs - a.clubs || b.urgent - a.urgent)
      .slice(0, 6);

    // Pool players who would beat the bar at one of your clubs and fit its budget.
    const negotiating = new Set(s.deals.filter((d) => d.stage === 'negotiating').map((d) => d.playerId));
    const pool = this.getPool().filter((p) => !negotiating.has(p.id));
    // With no clubs yet, match the pool against the leads instead: a ready answer when you court them.
    const poolFits = (yourClubs.length ? yourClubs : leads)
      .flatMap((n) =>
        pool
          .filter((p) => p.position === n.position && p.club?.id !== n.club.id)
          .filter((p) => !p.club || n.transferBudget <= 0 || p.value <= n.transferBudget)
          .map((p) => ({ player: p, club: n.club, position: n.position, margin: p.ovr - (n.average + 1), severity: n.severity }))
          .filter((x) => x.margin >= 0),
      )
      .sort((a, b) => b.severity - a.severity || b.margin - a.margin)
      .slice(0, 8)
      .map(({ severity: _, club, ...rest }) => ({ ...rest, club: badge(s.clubs[club.id]!) }));

    const rumours = s.rivals.flatMap((r) => {
      const chase = r.pursuit?.rumoured ? r.pursuit : undefined;
      const p = chase && s.players[chase.playerId];
      if (!chase || !p) return [];
      return [
        {
          rival: `${r.firstName} ${r.lastName}`,
          player: { id: p.id, name: `${p.firstName} ${p.lastName}` },
          club: badge(s.clubs[chase.clubId]!),
          advanced: chase.progress >= 0.7,
          yours: negotiating.has(p.id) || !!s.pool[p.id],
        },
      ];
    });

    const start = sc.startedOn ?? CAREER_START;
    const issue = Math.floor((s.date - start) / 7) + 1;
    return {
      ...buildTouchline(s, { issue, mine: mineSet, yourClubs, needsOf }),
      issue,
      date: s.date,
      seasonLabel: seasonLabel(s.season.year),
      countryName: s.countries[sc.homeCountry]!.name,
      countryId: sc.homeCountry,
      yourClubs,
      noClubs: mine.length === 0,
      leads,
      demand,
      poolFits,
      rumours: rumours.slice(0, 5),
      pressOpen: pressOpen(s),
      gossip: gossip(s),
      dressingRoom: dressingRoom(s).map((x) => {
        const p = x.playerId ? s.players[x.playerId] : undefined;
        return {
          ...storyLine(s, x),
          kind: x.kind,
          club: badge(s.clubs[x.clubId]!),
          player: p && { id: p.id, name: `${p.firstName} ${p.lastName}`, position: p.naturalPosition },
          read: yourRead(s, x),
        };
      }),
      aboutYou: (s.scout!.press?.open ? s.scout!.press.items : []).filter((i) => s.date - i.date < 7).map((i) => this.pressItemView(i, i.value)),
    };
  }

  private pressItemView(i: PressItem, value: number): PressItemView {
    const s = this.s;
    const p = i.playerId ? s.players[i.playerId] : undefined;
    return {
      id: i.id,
      date: i.date,
      speaker: i.speaker,
      role: i.role,
      quote: i.quote,
      value: Math.round(value * 10) / 10,
      player: p && { id: p.id, name: `${p.firstName} ${p.lastName}` },
      club: i.clubId && s.clubs[i.clubId] ? badge(s.clubs[i.clubId]!) : undefined,
      rivalId: i.rivalId,
    };
  }

  private pressView(): PressView {
    const s = this.s;
    const unlocked = isUnlocked(s, 'press');
    const open = pressOpen(s);
    const check = pressSwitchCheck(s, !open);
    const standing = Math.round(pressStanding(s));
    const label = pressLabel(standing);
    return {
      unlocked,
      open,
      canSwitch: check.ok,
      switchReason: check.reason,
      standing,
      label,
      effect: !open
        ? undefined
        : standing >= WARM
          ? 'Clubs are hearing good things: briefs and requests for advice come a little more often.'
          : standing <= -WARM
            ? "The paper isn't kind to you: a rival's rumour is more likely to be believed."
            : undefined,
      reasons: pressReasons(s)
        .slice(0, 6)
        .map((x) => this.pressItemView(x.item, x.value)),
      feud: (() => {
        const f = open ? s.scout!.press?.feud : undefined;
        return f && { ...f, nemesis: s.scout!.nemesis?.rivalId === f.rivalId };
      })(),
      question: (() => {
        const q = open ? s.scout!.press?.question : undefined;
        return q && { reporter: q.reporter, text: q.text, expiresOn: q.expiresOn, answers: ANSWERS[q.kind] };
      })(),
    };
  }

  setPressOpen(open: boolean) {
    setPressOpen(this.s, open);
  }

  answerPress(answer: AnswerKey) {
    answerPress(this.s, answer);
  }

  makePeace() {
    makePeace(this.s);
  }

  /** Step into a deal's talks. Selling the project in person takes a meeting (and a day). */
  stepIntoTalks(dealId: number, key: MoveKey): { message: string; advance?: AdvanceSummary } {
    this.assertActive();
    const s = this.s;
    const d = s.deals.find((x) => x.id === dealId);
    if (!d) throw new ScoutingError('That deal is gone.');
    const opt = moveOptions(s, d).find((o) => o.key === key);
    if (!opt?.ok) throw new ScoutingError(opt?.reason ?? "That doesn't help with what's holding him back.");
    let advance: AdvanceSummary | undefined;
    const phone = (s.scout!.rapport[d.playerId] ?? 0) >= 40;
    if (key === 'project' && !phone) advance = this.meet({ kind: 'player', id: d.playerId }).advance;
    if (d.stage !== 'negotiating') throw new ScoutingError('The talks ended while you were on your way.');
    const message = stepIn(s, d, key);
    d.log.push({ date: s.date, text: message, tone: key === 'walk' ? 'neutral' : 'good' });
    return { message, advance };
  }

  private rivalInterest(playerId: PlayerId): RivalInterestView[] {
    return knownInterest(this.s, playerId).map(({ rival, club, advanced }) => ({
      rivalId: rival.id,
      rivalName: `${rival.firstName} ${rival.lastName}`,
      club: badge(club),
      advanced,
    }));
  }

  /** Prodigies your work has just revealed (each returned once, for the reveal overlay). */
  takeDiscoveries(): DiscoveryView[] {
    const s = this.s;
    const out = s.pendingDiscoveries.flatMap((id) => {
      const p = s.players[id];
      if (!p) return [];
      const club = p.clubId ? s.clubs[p.clubId] : undefined;
      return [
        {
          id: p.id,
          name: `${p.firstName} ${p.lastName}`,
          age: ageOn(p.birthDate, s.date),
          position: p.naturalPosition,
          portraitSeed: p.portraitSeed,
          nationalityId: p.nationality,
          club: club && badge(club),
          potential: fog(s, p).potential,
        },
      ];
    });
    s.pendingDiscoveries = [];
    return out;
  }

  private representationView(p: Player): PlayerView['representation'] {
    const sc = this.s.scout;
    if (!sc || sc.employment.mode !== 'freelance' || p.clubId) return null;
    if (sc.represented.includes(p.id)) return { status: 'represented' };
    const check = representCheck(this.s, p);
    return check.ok ? { status: 'available' } : { status: 'unavailable', reason: check.reason };
  }

  private mandateBadge(p: Player): PlayerView['mandate'] {
    const s = this.s;
    const m = s.mandates.find((x) => x.playerId === p.id && (x.status === 'active' || x.status === 'offered'));
    if (!m) return undefined;
    return {
      id: m.id,
      club: badge(s.clubs[m.clubId]!),
      askingFee: m.askingFee,
      commissionPct: m.commissionPct,
      commission: mandateCommission(s, m, m.askingFee),
      status: m.status as 'offered' | 'active',
      daysLeft: m.deadline !== undefined && m.status === 'active' ? Math.max(0, m.deadline - s.date) : undefined,
    };
  }

  acceptMission(id: number): void {
    this.assertActive();
    acceptMission(this.s, id);
  }

  declineMission(id: number): void {
    declineMission(this.s, id);
  }

  /** How a player looks against each active brief from this club, using only what you can see. */
  /** Deals for this brief: same club and position, opened since you accepted it. */
  private missionRecommendations(m: Mission): MissionRecommendationView[] {
    const s = this.s;
    return missionDeals(s, m).flatMap((d) => {
      const p = s.players[d.playerId];
      if (!p) return [];
      const checks = this.briefChecks(m, p, d.fee);
      return [
        {
          dealId: d.id,
          player: {
            id: p.id,
            name: `${p.firstName} ${p.lastName}`,
            portraitSeed: p.portraitSeed,
            nationalityId: p.nationality,
            age: ageOn(p.birthDate, s.date),
          },
          stage: d.stage,
          fit: checks.some((c) => c.status === 'no') ? 'no' : checks.every((c) => c.status === 'yes') ? 'yes' : 'maybe',
          completed: m.dealId === d.id,
        },
      ];
    });
  }

  private missionFits(p: Player, club: Club, pos: Position, fee: USD): MissionFitView[] {
    return this.s.missions
      .filter((m) => m.status === 'active' && m.clubId === club.id)
      .map((m) => ({
        id: m.id,
        position: m.position,
        deadline: m.deadline,
        reward: m.reward,
        checks: this.briefChecks(m, p, fee),
        preferences: m.preferences && this.preferenceChecks(m, p, club),
        samePosition: m.position === pos,
      }));
  }

  /** Each requirement of a brief against what you can see of the player. */
  private briefChecks(m: Mission, p: Player, fee: USD): MissionFitView['checks'] {
    const s = this.s;
    const age = ageOn(p.birthDate, s.date);
    const r = m.requirements;
    const range = fog(s, p).positions[m.position];
    const checks: MissionFitView['checks'] = [
      {
        label: `${m.position} rated ${r.minOvr}+ (you: ${range[0]}–${range[1]})`,
        status: range[0] >= r.minOvr ? 'yes' : range[1] < r.minOvr ? 'no' : 'maybe',
      },
    ];
    if (r.maxAge !== undefined) checks.push({ label: `Aged ${r.maxAge} or under (${age})`, status: age <= r.maxAge ? 'yes' : 'no' });
    if (r.minAge !== undefined) checks.push({ label: `Aged ${r.minAge} or over (${age})`, status: age >= r.minAge ? 'yes' : 'no' });
    if (r.maxFee !== undefined)
      checks.push({ label: `Fee up to ${formatUSD(r.maxFee)} (${fee ? formatUSD(fee) : 'free'})`, status: fee <= r.maxFee ? 'yes' : 'no' });
    if (r.foot) checks.push({ label: `${r.foot}-footed (${p.foot})`, status: p.foot === r.foot || p.foot === 'Both' ? 'yes' : 'no' });
    return checks;
  }

  /** The club's discussed preferences against what you can see of the player. */
  private preferenceChecks(m: Mission, p: Player, club: Club): MissionFitView['checks'] {
    const s = this.s;
    const pref = m.preferences!;
    const age = ageOn(p.birthDate, s.date);
    const wage = brokeredWage(s, p, club);
    const attrs = fog(s, p).attributes;
    return [
      { label: `Wage up to ${formatUSD(pref.maxWage)}/wk (${formatUSD(wage)})`, status: wage <= pref.maxWage ? 'yes' : 'no' },
      { label: `Ideally aged ${pref.idealAge[0]}–${pref.idealAge[1]} (${age})`, status: age >= pref.idealAge[0] && age <= pref.idealAge[1] ? 'yes' : 'no' },
      ...pref.keyAttributes.map(({ attribute, min }) => {
        const r = attrs[attribute];
        return {
          label: `${ATTRIBUTE_LABEL[attribute]} ${min}+ (you: ${r[0] === r[1] ? r[0] : `${r[0]}–${r[1]}`})`,
          status: (r[0] >= min ? 'yes' : r[1] < min ? 'no' : 'maybe') as 'yes' | 'maybe' | 'no',
        };
      }),
    ];
  }

  negotiateMission(id: number, key: NegotiationKey): { agreed: boolean; message: string } {
    this.assertActive();
    return negotiateMission(this.s, id, key);
  }

  discussMission(id: number): void {
    this.assertActive();
    discussMission(this.s, id);
  }

  // ── Recommendations ──

  /** Pitch a player to the Head Coach, in person or by phone (one day). */
  /**
   * A pitch takes a day in person, unless you already met the coach today (then put forward as many as you
   * like). A phone call takes no time.
   */
  pitch(args: PitchArgs): { deal: DealView; advance: AdvanceSummary } {
    this.assertActive();
    const club = this.s.clubs[args.clubId];
    const free = !!args.remote || (!!club && metToday(this.s, club.headCoachId));
    const deal = pitch(this.s, args);
    // Your name now goes with him: a report is filed from your estimate (after this pitch's answer).
    fileReportOnPitch(this.s, args.playerId, args.position);
    const advance = free ? this.noTime() : this.spend(1);
    if (!args.remote && club) this.stillInMeeting(club.headCoachId);
    return { deal: this.dealView(deal), advance: this.summarize(advance) };
  }

  getDeals(): DealView[] {
    return this.s.deals.map((d) => this.dealView(d));
  }

  private dealView(d: Deal): DealView {
    const s = this.s;
    const p = s.players[d.playerId];
    const club = s.clubs[d.clubId]!;
    return {
      id: d.id,
      player: p
        ? {
            id: p.id,
            name: `${p.firstName} ${p.lastName}`,
            portraitSeed: p.portraitSeed,
            nationalityId: p.nationality,
            age: ageOn(p.birthDate, s.date),
            ovrRange: fog(s, p).positions[d.position],
          }
        : null,
      club: { ...badge(club), cityName: s.cities[club.cityId]!.name },
      seller: d.sellingClubId && s.clubs[d.sellingClubId] ? badge(s.clubs[d.sellingClubId]!) : undefined,
      position: d.position,
      stage: d.stage,
      pitchedTo: d.pitchedTo,
      signOff: d.signOff,
      prospect: d.prospect,
      openedOn: d.openedOn,
      resolvesOn: d.resolvesOn,
      completedOn: d.completedOn,
      fee: d.fee,
      wage: d.wage,
      chance: d.chance,
      reason: d.reason,
      log: d.log,
      rivals: this.rivalInterest(d.playerId),
      talks:
        d.stage === 'negotiating' && p
          ? (() => {
              const t = talkStatus(s, d);
              const all = talkFactors(s, d);
              return {
                status: t.status,
                label: t.label,
                factors: all
                  .filter((f) => f.known)
                  .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
                  .map((f) => ({ key: f.key, label: f.label, value: Math.round(f.value * 10) / 10 })),
                hidden: all.filter((f) => !f.known).length,
                moves: moveOptions(s, d),
              };
            })()
          : undefined,
    };
  }

  getPitchPreview(playerId: PlayerId, clubId: ClubId, position?: Position): PitchPreview {
    const s = this.s;
    const p = s.players[playerId]!;
    const club = s.clubs[clubId]!;
    const positions = formationPositions(club);
    const pos = position && positions.includes(position) ? position : defaultPitchPosition(p, club);
    const f = fog(s, p);
    const seen = seenAverage(s, club, pos, clubPositionalAverage(s, club, pos));
    const avg = seen.range ? Math.round((seen.range[0] + seen.range[1]) / 2) : undefined;
    const est = f.positions[pos];
    const rights = pitchRights(s, p, club);
    const fee = pitchFee(s, p, rights.mandate?.askingFee);
    const wage = brokeredWage(s, p, club);
    const fullWage = offeredWage(s, p, club);
    const afford = canAfford(s, club, fee, wage, pos);
    const age = ageOn(p.birthDate, s.date);
    const policyOk = club.acceptsProspects === 'yes' || (club.acceptsProspects === 'prodigies' && f.prodigy);
    const officialView = (role: Official): OfficialPitchView => {
      const o = s.officials[club.headCoachId]!;
      const prob = s.scout ? signOffProbability(s, o, p, club, pos, fee) : 0.5;
      const remoteProb = s.scout ? signOffProbability(s, o, p, club, pos, fee, true) : 0.5;
      const readOf = (x: number) => (x >= 0.62 ? 'good' : x >= 0.38 ? 'toss-up' : 'long-shot') as OfficialPitchView['read'];
      const remote = s.scout ? remotePitchCheck(s, club.id) : { ok: false, trust: 0 };
      return {
        id: o.id,
        role,
        name: `${o.firstName} ${o.lastName}`,
        portraitSeed: o.portraitSeed,
        age: o.age,
        meeting: this.meetingView({ kind: 'official', id: o.id }),
        topPriorities: (Object.entries(o.priorities) as [string, number][])
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([k]) => PRIORITY_LABELS[k] ?? k),
        read: readOf(prob),
        remote: { ...remote, required: this.s.scout?.mentor ? MENTOR_PHONE_TRUST : REMOTE_PITCH_TRUST, read: readOf(remoteProb) },
      };
    };
    const latest = s.deals.find(
      (d) =>
        d.playerId === p.id && d.clubId === club.id && d.stage !== 'completed' && d.stage !== 'failed' && d.stage !== 'hijacked' && d.stage !== 'collapsed',
    );
    // A no isn't forever: when the rules let you try again, the old deal no longer blocks the pitch.
    const again = latest?.stage === 'rejected' ? repitchCheck(s, latest) : undefined;
    const existing = again?.ok ? undefined : latest;
    return {
      player: { id: p.id, name: `${p.firstName} ${p.lastName}`, age, naturalPosition: p.naturalPosition, prodigyKnown: f.prodigy, potential: f.potential },
      club: {
        ...badge(club),
        cityId: club.cityId,
        cityName: s.cities[club.cityId]!.name,
        formation: club.formation,
        acceptsProspects: club.acceptsProspects,
        transferBudget: club.transferBudget,
        wageRoom: wageRoomFor(s, club, pos),
        briefWage: briefWage(s, club, pos),
      },
      positions,
      position: pos,
      positionalAverage: avg,
      averageRange: seen.range,
      readTier: seen.tier,
      estimate: est,
      clearsBar: (() => {
        if (!seen.range) return 'unknown' as const;
        // Rivals chasing this need raise the bar a point each.
        const c = competition(s, club.id, pos);
        return est[0] > seen.range[1] + c ? ('yes' as const) : est[1] <= seen.range[0] + c ? ('no' as const) : ('maybe' as const);
      })(),
      prospectRoute: age <= 21 && policyOk && (!f.potential || avg === undefined || f.potential[1] > avg),
      fee,
      wage,
      wageSaving: usd(Math.max(0, fullWage - wage)),
      wageCeiling: wageCeiling(s, p, club, pos),
      acceptance: (() => {
        const probe = (w: USD) =>
          playerChance(s, {
            id: -1,
            playerId: p.id,
            clubId: club.id,
            position: pos,
            stage: 'negotiating',
            pitchedTo: [],
            prospect: false,
            openedOn: s.date,
            fee,
            wage: w,
            wageDemand: wage,
            log: [],
            mandateId: rights.mandate?.id,
            represented: rights.represented,
          });
        return { atAsk: probe(wage), atCeiling: probe(wageCeiling(s, p, club, pos)) };
      })(),
      report: (() => {
        const r = openReport(s, p.id);
        return r ? { role: r.role, rating: r.rating, sameRole: r.role === pos } : undefined;
      })(),
      pressure: s.scout ? pitchPressure(s, club.id, pos) : undefined,
      competition: competition(s, club.id, pos),
      specialties: matchingSpecialties(s, p, pos).map((sp) => sp.label),
      style: { ...styleView(styleOf(s, club), pos), fit: fitLabel(
          styleFit(
            s,
            (() => {
              // Judged on your read of him (the middle of each range), not the truth.
              const r = attributeRanges(s, p);
              return { ...p, attributes: Object.fromEntries(Object.entries(r).map(([k, v]) => [k, (v[0] + v[1]) / 2])) as Player['attributes'] };
            })(),
            club,
            pos,
          ),
        ),
      },
      settling: (() => {
        const f = settleForecast(s, p, club, s.date, true);
        if (!f.days) return undefined;
        const months = Math.max(1, Math.round(f.days / 30));
        const label = f.days <= 40 ? 'quick' : f.days <= 100 ? 'a few months' : f.days <= 170 ? 'slow' : 'very slow';
        return { months, label, reasons: f.reasons, unknownCharacter: knownTraits(s, p).length < characterOf(p).length } as const;
      })(),
      affordable: afford.ok,
      affordReason: afford.reason,
      newArrival: isNewArrival(p, s.date)
        ? (() => {
            // At the most the club could pay him: can any offer get him out this season?
            const best = newArrivalCheck(s, p, club, pos, usd(Number.MAX_SAFE_INTEGER));
            const atDemand = newArrivalCheck(s, p, club, pos);
            const needsRaise = best.ok && !atDemand.ok;
            return { until: settledOn(p)!, possible: best.ok, minWage: needsRaise ? usd(Math.ceil(p.wage * STEP_UP_RAISE)) : undefined, reason: (best.ok ? atDemand : best).reason };
          })()
        : undefined,
      inCity: s.scout?.location === club.cityId,
      work: { ok: rights.ok, reason: rights.reason },
      rivalInterest: this.rivalInterest(p.id),
      rights: !rights.ok ? 'none' : rights.mandate ? 'mandate' : rights.represented ? 'represented' : rights.open ? 'open' : rights.forEmployer ? 'employer' : 'club',
      commission: rights.mandate ? mandateCommission(s, rights.mandate, fee) : undefined,
      agreement: s.scout ? (({ ok, reason }) => ({ ok, reason }))(agreementCheck(s, club.id)) : { ok: false },
      coach: officialView('coach'),
      existing: existing && this.dealView(existing),
      freshness: freshness(s, p),
      seenOn: seenOn(s, p),
      seenMonthsAgo: (() => {
        const on = seenOn(s, p);
        return on === undefined ? undefined : Math.max(1, Math.round((s.date - on) / 30));
      })(),
      staleReason: s.knowledge[p.id]?.stale,
      repitch: again && {
        ok: again.ok,
        because: again.because,
        from: again.from,
        conditions: again.conditions,
        message: again.ok ? `They said no on ${formatDate(latest!.openedOn)}, but ${again.because}: you can try again.` : repitchMessage(latest!, again),
      },
      missions: this.missionFits(p, club, pos, fee),
      board: (() => {
        if (!s.scout || !needsBoard(s, club, fee, wage)) return undefined;
        const pres = presidentOf(s, club)!;
        const odds = boardOdds(s, p, club, fee, est[0] <= (avg ?? est[1]));
        return {
          president: `${pres.firstName} ${pres.lastName}`,
          policyLabel: presidentView(s, club)!.policyLabel,
          read: (odds.chance >= 0.62 ? 'good' : odds.chance >= 0.38 ? 'toss-up' : 'long-shot') as BoardPreview['read'],
          reasons: odds.reasons,
        };
      })(),
    };
  }

  /** Presidents asking you who should coach their club next. */
  getBoardAsks(): BoardAskView[] {
    const s = this.s;
    return (s.boardAsks ?? []).map((a) => {
      const club = s.clubs[a.clubId]!;
      const pres = s.presidents![a.presidentId]!;
      const out = s.officials[a.outgoingId];
      return {
        id: a.id,
        club: badge(club),
        president: `${pres.firstName} ${pres.lastName}`,
        outgoing: out ? `${out.firstName} ${out.lastName}` : 'the coach',
        reason: a.reason,
        daysLeft: Math.max(0, a.answerBy - s.date),
        candidates: a.candidates.flatMap((id) => {
          const o = s.officials[id];
          if (!o) return [];
          return [
            {
              id,
              name: `${o.firstName} ${o.lastName}`,
              age: o.age,
              relationship: Math.round(s.scout?.relationships[id] ?? 0),
              lastClub: s.clubs[o.clubId]?.name,
              formation: o.formation,
            },
          ];
        }),
      };
    });
  }

  /** Hand an active brief to a senior assistant: he shortlists and pitches under your name, for a cut. */
  delegateMission(assistantId: number, missionId: number) {
    delegateMission(this.s, assistantId, missionId);
  }

  /** Hand an active selling request to a senior assistant: he finds buyers and pitches under your name, for a cut. */
  delegateMandate(assistantId: number, mandateId: number) {
    delegateMandate(this.s, assistantId, mandateId);
  }

  recallJob(assistantId: number) {
    recallJob(this.s, assistantId);
  }

  /** Players waiting on your advice about a club. */
  getConsultations(): ConsultationView[] {
    const s = this.s;
    return (s.consultations ?? [])
      .filter((c) => !c.answer && !c.lapsed)
      .flatMap((c) => {
        const p = s.players[c.playerId];
        const to = s.clubs[c.clubId];
        const from = s.clubs[c.fromClubId];
        if (!p || !to || !from) return [];
        return [
          {
            id: c.id,
            player: {
              id: p.id,
              name: `${p.firstName} ${p.lastName}`,
              portraitSeed: p.portraitSeed,
              nationalityId: p.nationality,
              age: ageOn(p.birthDate, s.date),
              position: c.position,
              rapport: Math.round(s.scout?.rapport[p.id] ?? 0),
            },
            from: badge(from),
            to: { ...badge(to), leagueName: s.leagues[to.leagueId]!.name, formation: to.formation },
            fee: c.fee,
            read: c.read,
            marketKnowledge: Math.round(s.scout?.regionKnowledge[to.countryId] ?? 0),
            daysLeft: Math.max(0, c.answerBy - s.date),
            finderFee: c.finder ? finderFee(transferFee(s, p)) : undefined,
          },
        ];
      });
  }

  answerConsultation(id: number, answer: ConsultationAnswer): { message: string } {
    this.assertActive();
    return answerConsultation(this.s, id, answer);
  }

  answerBoardAsk(id: number, coachId: StaffId | null): { message: string } {
    return { message: answerBoardAsk(this.s, id, coachId) };
  }

  /** Clubs in a league, for the recommend dialog's club picker. */
  getLeagueClubs(leagueId: LeagueId): (ClubBadge & { cityName: string })[] {
    const s = this.s;
    return s.leagues[leagueId]!.clubIds.map((id) => ({ ...badge(s.clubs[id]!), cityName: s.cities[s.clubs[id]!.cityId]!.name })).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }

  /** Clubs worth pitching him to, judged only on what you can see (needs, averages, your estimate). */
  getClubSuggestions(playerId: PlayerId): ClubSuggestion[] {
    const s = this.s;
    const p = s.players[playerId]!;
    const est = estimate(fog(s, p).ovr);
    const sale = s.mandates.find((m) => m.status === 'active' && m.playerId === p.id);
    const fee = sale ? sale.askingFee : transferFee(s, p);
    const job0 = s.scout?.employment;
    const ownPlayer = job0?.mode === 'fulltime' && p.clubId === job0.clubId;
    const openToAll = !!sale || ownPlayer || (!p.clubId && !!s.scout?.represented.includes(p.id));
    const here = s.scout ? s.cities[s.scout.location]!.countryId : p.nationality;
    const scored: { club: Club; score: number; reason: string; avg?: number }[] = [];
    for (const club of Object.values(s.clubs)) {
      if (club.id === p.clubId) continue;
      const job = s.scout?.employment;
      // Full-time: you buy only for your employer, but you can sell its players to anyone.
      if (job?.mode === 'fulltime' && club.id !== job.clubId && !ownPlayer) continue;
      const isClient = job?.mode === 'freelance' ? job.clients.includes(club.id) : job?.clubId === club.id;
      const pos = p.naturalPosition;
      if (!formationPositions(club).includes(pos)) continue;
      const inCity = s.scout?.location === club.cityId;
      const known = s.scout?.relationships[club.headCoachId] ?? 0;
      if (!isClient && !inCity && !known && club.countryId !== here) continue;
      // Budgets are public: don't suggest clubs that obviously can't pay.
      if (!isClient && !canAfford(s, club, fee, brokeredWage(s, p, club), pos).ok) continue;
      // What you can see: your read on their average and needs (nothing when you don't know the club).
      const seen = seenAverage(s, club, pos, clubPositionalAverage(s, club, pos));
      const avg = seen.range ? Math.round((seen.range[0] + seen.range[1]) / 2) : undefined;
      const need = this.knownNeeds(club).find((n) => n.position === pos)?.severity ?? 0;
      const margin = avg === undefined ? 0 : est - avg;
      if (avg !== undefined && margin < -3 && !isClient && !inCity && !known) continue;
      // Selling: when you can't see a club's level, its division is the hint. A player his own club doesn't need fits a smaller club.
      const sellerTier = p.clubId ? s.clubs[p.clubId]!.tier : undefined;
      const stepDown = openToAll && avg === undefined && sellerTier !== undefined ? clamp((club.tier - sellerTier) * 3, -6, 6) : 0;
      const score = margin * 0.6 + need * 10 + (inCity ? 6 : 0) + known / 10 + (isClient ? 25 : 0) + (openToAll && margin >= 0 ? 4 : 0) + stepDown;
      const reason =
        openToAll && !isClient && margin >= 0 && need >= 0.2
          ? `Needs a ${pos}`
          : isClient
            ? job?.mode === 'fulltime'
              ? 'Your employer'
              : 'Your client'
            : inCity
              ? 'In your city'
              : known
                ? 'You know people there'
                : need >= 0.45
                  ? `Urgent need at ${pos}`
                  : avg !== undefined
                    ? `Average ${avg} at ${pos}`
                    : 'Their needs: unknown';
      scored.push({ club, score, reason, avg });
    }
    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, 12)
      .map(({ club, reason, avg }) => ({
        club: {
          ...badge(club),
          cityName: s.cities[club.cityId]!.name,
          countryName: s.countries[club.countryId]!.name,
          leagueName: s.leagues[club.leagueId]!.name,
        },
        reason,
        positionalAverage: avg,
      }));
  }

  // ── Scouting queries ──

  getScout(): ScoutView | null {
    const s = this.s;
    const sc = s.scout;
    if (!sc) return null;
    const city = s.cities[sc.location]!;
    return {
      name: sc.name,
      background: sc.background,
      backgroundLabel: BACKGROUNDS[sc.background].label,
      difficulty: sc.difficulty,
      money: sc.money,
      location: {
        cityId: city.id,
        cityName: city.name,
        countryId: city.countryId,
        countryName: s.countries[city.countryId]!.name,
        lat: city.lat,
        lon: city.lon,
        isHome: sc.location === sc.homeCity,
        nightly: nightlyCost(s, sc.location),
        clubs: Object.values(s.clubs)
          .filter((c) => c.cityId === city.id)
          .sort((a, b) => a.tier - b.tier)
          .map(badge),
      },
      homeCity: { id: sc.homeCity, name: s.cities[sc.homeCity]!.name },
      homeCountry: { id: sc.homeCountry, name: s.countries[sc.homeCountry]!.name },
      reputation: sc.reputation,
      skills: sc.skills,
      markets: Object.entries(sc.regionKnowledge)
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([id, level]) => ({ countryId: id as CountryId, name: s.countries[id as CountryId]!.name, level })),
      ledger: s.ledger.slice(0, 50),
      poolSize: Object.keys(s.pool).length,
      debt: sc.brokeSince !== undefined ? { since: sc.brokeSince, daysLeft: Math.max(0, BANKRUPTCY_DAYS - (s.date - sc.brokeSince)) } : undefined,
      careerOver: s.careerOver,
      employmentLabel:
        sc.employment.mode === 'fulltime'
          ? `${sc.employment.title} · ${s.clubs[sc.employment.clubId]!.shortName}`
          : `Freelance · ${sc.employment.clients.length}/${clientCapacity(s)} clients`,
      employer: sc.employment.mode === 'fulltime' ? { club: badge(s.clubs[sc.employment.clubId]!), title: sc.employment.title } : undefined,
      unlocked: {
        assistants: staffAvailable(s),
        mandates: isUnlocked(s, 'mandates'),
        representation: isUnlocked(s, 'representation'),
        agency: isUnlocked(s, 'agency'),
        academy: isUnlocked(s, 'academy'),
      },
      nextUnlock: nextUnlock(s),
      pendingOffers: s.offers.length,
      pendingMissions: s.missions.filter((m) => m.status === 'offered').length,
      pendingMandates: s.mandates.filter((m) => m.status === 'offered').length,
      idleAssistants: s.assistants.filter((a) => !a.task && !a.job && !a.analysis && a.officeId === undefined).length,
      activeHunts: s.hunts.filter((h) => h.status === 'active').length,
      scenario: (() => {
        const sc = s.scenario;
        const prog = sc && scenarioProgress(s);
        if (!sc || !prog) return undefined;
        const def = SCENARIOS[sc.id];
        return { name: def.name, goal: def.goal, deadline: sc.deadline, daysLeft: Math.max(0, sc.deadline - s.date), status: sc.status, label: prog.label, fraction: prog.fraction };
      })(),
      goals: (() => {
        const mine = s.objectives.filter((o) => o.season === s.season.year);
        return { done: mine.filter((o) => o.status === 'done').length, total: mine.length };
      })(),
      unreadInbox: s.inboxSeenId === undefined ? 0 : s.news.filter((n) => n.id >= s.inboxSeenId! && isInbox(n)).length,
      rivalThreats: s.rivals.filter(
        (r) => r.pursuit?.rumoured && (s.pool[r.pursuit.playerId] || s.deals.some((d) => d.stage === 'negotiating' && d.playerId === r.pursuit!.playerId)),
      ).length,
    };
  }

  getSearches(): SearchSummary[] {
    return this.s.searches.map((r) => searchSummary(r));
  }

  getSearch(id: number): SearchView | null {
    const r = this.s.searches.find((x) => x.id === id);
    if (!r) return null;
    const rows = r.results.map((pid) => this.s.players[pid]).filter((p): p is Player => !!p);
    const club = r.filters.forClub ? this.s.clubs[r.filters.forClub] : undefined;
    return {
      ...searchSummary(r),
      forClub: club && { id: club.id, name: club.name },
      results: rows.map((p) => {
        // Shown at the position the search judged him at, so the rating matches what was searched for.
        const as = r.judgedAs?.[p.id];
        const base = this.playerRow(p);
        const range = as ? fog(this.s, p).positions[as] : undefined;
        const row = range && as ? { ...base, position: as, ovr: estimate(range), ovrRange: range } : base;
        if (!club || p.clubId === club.id) return row;
        const ask = brokeredWage(this.s, p, club);
        return { ...row, ask, wageFits: canAfford(this.s, club, usd(0), ask, as ?? p.naturalPosition).ok };
      }),
    };
  }

  getPool(): (PlayerRow & { addedOn: number; starred: boolean; report?: { by: string; rating: number } })[] {
    const s = this.s;
    return Object.entries(s.pool)
      .map(([id, entry]) => ({ p: s.players[id as PlayerId], entry }))
      .filter((x): x is { p: Player; entry: (typeof s.pool)[PlayerId] } => !!x.p)
      .map(({ p, entry }) => ({
        ...this.playerRow(p),
        addedOn: entry.addedOn,
        starred: entry.starred,
        report: entry.report && { by: entry.report.by, rating: entry.report.rating },
      }));
  }

  /**
   * Players you can't pitch to this club right now: he plays there, you already have a deal going there,
   * or the club turned him down and nothing has changed yet. Keyed by player id.
   */
  getPitchBlocks(clubId: ClubId): Record<string, { why: 'here' | 'open' | 'rejected' | 'new'; text: string }> {
    const s = this.s;
    const out: Record<string, { why: 'here' | 'open' | 'rejected' | 'new'; text: string }> = {};
    const club = s.clubs[clubId];
    if (!club) return out;
    for (const id of club.squad) out[id] = { why: 'here', text: `Plays for ${club.name}` };
    // In his first season elsewhere, and no wage this club could pay would change his mind.
    for (const p of Object.values(s.players)) {
      if (out[p.id] || !isNewArrival(p, s.date)) continue;
      if (!newArrivalCheck(s, p, club, defaultPitchPosition(p, club), usd(Number.MAX_SAFE_INTEGER)).ok) out[p.id] = { why: 'new', text: `New arrival: stays until ${formatDate(settledOn(p)!)}` };
    }
    // Newest deal per player decides (deals are kept newest first).
    const seen = new Set<string>();
    for (const d of s.deals) {
      if (d.clubId !== clubId || seen.has(d.playerId)) continue;
      seen.add(d.playerId);
      if (out[d.playerId]) continue;
      if (d.stage === 'negotiating' || d.stage === 'agreed') out[d.playerId] = { why: 'open', text: d.stage === 'agreed' ? 'Terms agreed' : 'Under negotiation' };
      else if (d.stage === 'rejected') {
        const again = repitchCheck(s, d);
        if (!again.ok) out[d.playerId] = { why: 'rejected', text: repitchMessage(d, again) };
      }
    }
    return out;
  }

  /** Who you can put forward: your pool, plus players you are selling for a client or representing (pool or not). */
  getRecommendCandidates(): (PlayerRow & { addedOn: number; starred: boolean; tag?: 'sale' | 'represented'; saleFor?: string; fee: USD })[] {
    const s = this.s;
    const rows = new Map(
      this.getPool().map((r) => [r.id, { ...r } as PlayerRow & { addedOn: number; starred: boolean; tag?: 'sale' | 'represented'; saleFor?: string }]),
    );
    const add = (id: PlayerId, tag: 'sale' | 'represented', saleFor?: string) => {
      const p = s.players[id];
      if (!p) return;
      const row = rows.get(id) ?? { ...this.playerRow(p), addedOn: s.date, starred: false };
      rows.set(id, { ...row, tag, saleFor });
    };
    for (const id of s.scout?.represented ?? []) add(id, 'represented');
    for (const m of s.mandates) if (m.status === 'active') add(m.playerId, 'sale', s.clubs[m.clubId]?.name);
    // The fee a buying club would pay today (what mission briefs are checked against), not just market value.
    return [...rows.values()].map((r) => {
      const mandate = s.mandates.find((m) => m.status === 'active' && m.playerId === r.id);
      return { ...r, fee: pitchFee(s, s.players[r.id]!, mandate?.askingFee) };
    });
  }

  getLocationTree(): LocationTree {
    const s = this.s;
    return {
      continents: Object.values(s.continents).map((cont) => ({
        id: cont.id,
        name: cont.name,
        countries: Object.values(s.countries)
          .filter((c) => c.continentId === cont.id)
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((c) => ({
            id: c.id,
            name: c.name,
            leagues: c.leagueIds.map((lid) => ({ id: lid, name: s.leagues[lid]!.name, level: s.leagues[lid]!.level })),
            regions: c.regionIds.map((rid) => {
              const r = s.regions[rid]!;
              return { id: r.id, name: r.name, cities: r.cityIds.map((cid) => ({ id: cid, name: s.cities[cid]!.name })) };
            }),
          })),
      })),
    };
  }

  // ── Queries ──

  getClock(): Clock {
    const s = this.s;
    const { start, end } = seasonWindow(s.season.year);
    return {
      date: s.deadline?.date ?? s.date, // deadline day shows its own date while it is played
      seasonYear: s.season.year,
      seasonLabel: seasonLabel(s.season.year),
      phase: s.date < start ? 'pre-season' : s.date <= end ? 'season' : 'off-season',
      transferWindow: isTransferWindow(s.date) || !!s.deadline,
      nextMatchDate: nextMatchDate(s),
      deadlineHour: s.deadline?.hour,
      pendingReview: s.pendingReview,
    };
  }

  /** Inbox: your messages (career, money, news about your players). News: everything else. */
  getNews(box: 'inbox' | 'news' = 'news', limit = 150): NewsItem[] {
    return this.s.news.filter((n) => isInbox(n) === (box === 'inbox')).slice(0, limit);
  }

  /** Marks the inbox read; returns the previous marker so the screen can highlight what was new. */
  markInboxRead(): number {
    const s = this.s;
    const before = s.inboxSeenId ?? s.counters.news;
    s.inboxSeenId = s.counters.news;
    return before;
  }

  getWorldSummary(): WorldSummary {
    const s = this.s;
    const cityClubs = new Map<string, Club[]>();
    for (const c of Object.values(s.clubs)) cityClubs.set(c.cityId, [...(cityClubs.get(c.cityId) ?? []), c]);
    return {
      seed: s.seed,
      date: s.date,
      continents: Object.values(s.continents),
      countries: Object.values(s.countries).map((c) => this.countrySummary(c.id)),
      clubCities: [...cityClubs.entries()].map(([cityId, clubs]) => {
        const city = s.cities[cityId as keyof GameState['cities']]!;
        return {
          id: city.id,
          name: city.name,
          countryId: city.countryId,
          lat: city.lat,
          lon: city.lon,
          clubs: clubs.length,
          bestTier: Math.min(...clubs.map((c) => c.tier)) as Club['tier'],
        };
      }),
      totals: {
        clubs: Object.keys(s.clubs).length,
        players: Object.keys(s.players).length,
        freeAgents: s.freeAgents.length,
        leagues: Object.keys(s.leagues).length,
      },
    };
  }

  private countrySummary(id: CountryId): CountrySummary {
    const s = this.s;
    const c = s.countries[id]!;
    const clubs = c.leagueIds.flatMap((l) => s.leagues[l]!.clubIds.map((cid) => s.clubs[cid]!));
    const top = clubs.reduce<Club | undefined>((best, cl) => (!best || cl.reputation > best.reputation ? cl : best), undefined);
    return {
      id: c.id,
      name: c.name,
      mapId: c.mapId,
      continentId: c.continentId,
      strength: c.strength,
      wealthIndex: c.wealthIndex,
      culture: c.culture,
      leagueCount: c.leagueIds.length,
      clubCount: clubs.length,
      playerCount: clubs.reduce((n, cl) => n + cl.squad.length, 0),
      topClub: top && badge(top),
    };
  }

  getCountry(id: CountryId): CountryView {
    const s = this.s;
    const c = s.countries[id]!;
    const clubsInCity = new Map<string, number>();
    for (const cl of Object.values(s.clubs)) if (cl.countryId === id) clubsInCity.set(cl.cityId, (clubsInCity.get(cl.cityId) ?? 0) + 1);
    return {
      ...this.countrySummary(id),
      continentName: s.continents[c.continentId]!.name,
      costIndex: c.costIndex,
      regions: c.regionIds.map((rid) => {
        const r = s.regions[rid]!;
        return {
          name: r.name,
          cities: r.cityIds.map((cid) => {
            const ci = s.cities[cid]!;
            return { id: ci.id, name: ci.name, lat: ci.lat, lon: ci.lon, clubs: clubsInCity.get(cid) ?? 0 };
          }),
        };
      }),
      leagues: c.leagueIds.map((lid, idx) => this.leagueView(lid, idx, c.leagueIds.length)),
      freeAgents: s.freeAgents.filter((pid) => s.players[pid]!.nationality === id).length,
    };
  }

  private leagueView(lid: LeagueId, idx: number, levels: number): LeagueView {
    const s = this.s;
    const l = s.leagues[lid]!;
    const fixtures = s.fixtures[lid] ?? [];
    const played = fixtures.filter((f) => f.result);
    return {
      id: l.id,
      name: l.name,
      level: l.level,
      clubs: l.clubIds.map((cid) => this.clubRow(s.clubs[cid]!)).sort((a, b) => b.xiOvr - a.xiOvr),
      table: this.table(lid),
      rounds: fixtures.reduce((m, f) => Math.max(m, f.round), 0),
      currentRound: played.reduce((m, f) => Math.max(m, f.round), 0) || 1,
      promotionSpots: promotionSpots(l.clubIds.length),
      hasPromotion: idx > 0,
      hasRelegation: idx < levels - 1,
    };
  }

  private table(lid: LeagueId): TableRowView[] {
    return leagueTable(this.s, lid).map((r, i) => ({ ...r, position: i + 1, club: badge(this.s.clubs[r.clubId]!) }));
  }

  getRound(leagueId: LeagueId, round: number): FixtureView[] {
    return (this.s.fixtures[leagueId] ?? []).filter((f) => f.round === round).map((f) => this.fixtureView(f));
  }

  /** Latest round of the biggest top flights, for the inbox. */
  getFeaturedResults(count = 6): FeaturedLeague[] {
    const s = this.s;
    return Object.values(s.countries)
      .sort((a, b) => b.strength - a.strength || b.wealthIndex - a.wealthIndex)
      .slice(0, count)
      .map((c) => {
        const lid = c.leagueIds[0]!;
        const played = (s.fixtures[lid] ?? []).filter((f) => f.result);
        const round = played.reduce((m, f) => Math.max(m, f.round), 0);
        return {
          leagueId: lid,
          leagueName: s.leagues[lid]!.name,
          countryId: c.id,
          countryName: c.name,
          round,
          fixtures: round ? this.getRound(lid, round) : [],
        };
      });
  }

  private fixtureView(f: Fixture): FixtureView {
    const s = this.s;
    const name = (id?: PlayerId) => {
      const p = id ? s.players[id] : undefined;
      return p ? `${p.firstName[0]}. ${p.lastName}` : 'Unknown';
    };
    return {
      id: f.id,
      round: f.round,
      date: f.date,
      leagueName: s.leagues[f.leagueId]!.name,
      home: badge(s.clubs[f.homeId]!),
      away: badge(s.clubs[f.awayId]!),
      result: f.result && {
        homeGoals: f.result.homeGoals,
        awayGoals: f.result.awayGoals,
        attendance: f.result.attendance,
        goals: f.result.goals.map((g) => ({
          minute: g.minute,
          clubId: g.clubId,
          ownGoal: g.ownGoal,
          name: g.ownGoal ? 'Own goal' : name(g.scorerId),
          assist: g.assistId ? name(g.assistId) : undefined,
        })),
        motm: f.result.motmId ? name(f.result.motmId) : undefined,
      },
    };
  }

  private squadOf(club: Club): Player[] {
    return club.squad.map((id) => this.s.players[id]!);
  }

  private clubRow(club: Club): ClubRow {
    const squad = this.squadOf(club);
    const xi = bestXI(club.formation, squad);
    return {
      ...badge(club),
      cityName: this.s.cities[club.cityId]!.name,
      reputation: club.reputation,
      formation: club.formation,
      xiOvr: Math.round(xi.reduce((n, x) => n + x.ovr, 0) / xi.length),
      squadValue: usd(squad.reduce((n, p) => n + p.value, 0)),
      transferBudget: club.transferBudget,
    };
  }

  getClub(id: ClubId): ClubView {
    const s = this.s;
    const club = s.clubs[id]!;
    const squad = this.squadOf(club);
    const city = s.cities[club.cityId]!;
    const country = s.countries[club.countryId]!;
    const league = s.leagues[club.leagueId]!;
    const available = squad.filter((p) => !p.injury || p.injury.until <= s.date);
    const lineup = bestXI(club.formation, available).map((slot) => {
      const p = slot.playerId ? s.players[slot.playerId] : undefined;
      const range = p ? fog(s, p).positions[slot.position] : undefined;
      return {
        ...slot,
        ovr: range ? estimate(range) : 0,
        ovrRange: range,
        name: p ? `${p.firstName[0]}. ${p.lastName}` : undefined,
        portraitSeed: p?.portraitSeed,
      };
    });
    const position = leagueTable(s, league.id).findIndex((r) => r.clubId === id) + 1;
    return {
      ...badge(club),
      city: { id: city.id, name: city.name, lat: city.lat, lon: city.lon },
      country: { id: country.id, name: country.name, wealthIndex: country.wealthIndex },
      league: { id: league.id, name: league.name, level: league.level },
      reputation: club.reputation,
      founded: club.founded,
      stadium: club.stadium,
      capacity: club.capacity,
      transferBudget: club.transferBudget,
      wageBudget: club.wageBudget,
      wageBill: usd(squad.reduce((n, p) => n + p.wage, 0)),
      squadValue: usd(squad.reduce((n, p) => n + p.value, 0)),
      averageAge: Math.round((squad.reduce((n, p) => n + ageOn(p.birthDate, s.date), 0) / squad.length) * 10) / 10,
      formation: club.formation,
      style: styleView(styleOf(s, club)),
      acceptsProspects: club.acceptsProspects,
      lineup,
      needs: this.knownNeeds(club),
      smear: (() => {
        const m = s.scout ? activeSmear(s, club.id) : undefined;
        if (!m) return undefined;
        const r = s.rivals.find((x) => x.id === m.rivalId);
        return { by: r ? `${r.firstName} ${r.lastName}` : 'A rival', amount: m.amount, cleared: !!m.cleared, until: m.until };
      })(),
      pitchRecord: (() => {
        if (!s.scout) return undefined;
        const coach = s.officials[club.headCoachId];
        return {
          noes: coachNoes(s, club.id),
          maxNoes: patienceNoes(s, club.id),
          coldUntil: coach ? coldUntil(s, coach.id) : undefined,
          hit: hitRate(s, club.id),
        };
      })(),
      needsRead: (() => {
        const level = readLevel(s, club.id);
        const r = s.clubReads?.[club.id];
        const e = s.scout?.employment;
        const works = !!e && (e.mode === 'fulltime' ? e.clubId === club.id : e.clients.includes(club.id));
        const study = studyResult(s, club);
        return {
          tier: tierOf(level),
          level,
          stale: r?.stale,
          since: r?.date,
          floor: works ? 'You work for them: they keep you informed.' : undefined,
          study: { days: studyDays(club), level: study, useful: study > level },
          paid: s.scout
            ? {
                insider: insiderCheck(s, club.id),
                analysts: s.assistants.map((a) => {
                  const c = analysisCheck(s, a.id);
                  return { id: a.id, name: `${a.firstName} ${a.lastName}`, skill: a.skill, ok: c.ok, reason: c.reason };
                }),
                studying: s.assistants.filter((a) => a.analysis?.clubId === club.id).map((a) => ({ name: `${a.firstName} ${a.lastName}`, until: a.analysis!.until })),
                data: { countryId: club.countryId, country: s.countries[club.countryId]!.name, cost: dataCost(s, club.countryId), subscribed: !!s.scout.dataSubs?.includes(club.countryId) },
              }
            : null,
          asks: s.scout
            ? {
                coach: (() => {
                  const c = askCoachCheck(s, club.id);
                  const o = s.officials[club.headCoachId]!;
                  return { name: `${o.firstName} ${o.lastName}`, ok: c.ok, reason: c.reason, chance: c.chance, cost: c.cost };
                })(),
                players: insidePlayers(s, club.id).map((p) => {
                  const c = askPlayerCheck(s, p.id);
                  return { id: p.id, name: `${p.firstName} ${p.lastName}`, position: p.naturalPosition, ok: c.ok, reason: c.reason };
                }),
                rivals: swapRivals(s, club.id).map((r) => {
                  const c = swapCheck(s, club.id, r.id);
                  return { id: r.id, name: `${r.firstName} ${r.lastName}`, ok: c.ok, reason: c.reason };
                }),
              }
            : null,
        };
      })(),
      squad: squad.map((p) => this.playerRow(p, club)).sort((a, b) => POSITIONS.indexOf(a.position) - POSITIONS.indexOf(b.position) || b.ovr - a.ovr),
      coach: this.official(s.officials[club.headCoachId]!),
      president: presidentView(s, club),
      leaguePosition: position || undefined,
      fixtures: (s.fixtures[league.id] ?? []).filter((f) => f.homeId === id || f.awayId === id).map((f) => this.fixtureView(f)),
      history: [...club.history]
        .reverse()
        .map((h) => ({ season: seasonLabel(h.season), leagueName: s.leagues[h.leagueId]?.name ?? '—', position: h.position, points: h.points })),
      work: s.scout ? this.clubWork(club.id) : null,
    };
  }

  private clubWork(clubId: ClubId): ClubWorkView {
    const s = this.s;
    const e = s.scout!.employment;
    const status = e.mode === 'fulltime' ? (e.clubId === clubId ? 'employer' : 'none') : e.clients.includes(clubId) ? 'client' : 'none';
    const check = agreementCheck(s, clubId);
    return { status, trust: clubTrust(s, clubId), reasons: standingReasons(s, clubId).map((r) => ({ label: r.label, value: Math.round(r.value) })), canPropose: check.ok, proposeReason: check.reason, signings: clubRecord(s.scout!, clubId).signings, retainer: s.scout!.employment.mode === 'freelance' ? retainerOf(s, clubId) : undefined };
  }

  private official(o: ClubOfficial): OfficialView {
    return {
      id: o.id,
      role: o.role,
      firstName: o.firstName,
      lastName: o.lastName,
      age: o.age,
      priorities: o.priorities,
      stubbornness: o.stubbornness,
      portraitSeed: o.portraitSeed,
      nationality: this.s.countries[o.nationality]!.name,
      meeting: this.s.scout ? this.meetingView({ kind: 'official', id: o.id }) : null,
    };
  }

  private meetingView(target: MeetTarget): MeetingView {
    const s = this.s;
    const m = meetingInfo(s, target);
    // With a coach, what you see is your standing with his club; with a player, your rapport.
    const coachClub = target.kind === 'official' ? s.officials[target.id]?.clubId : undefined;
    const level = coachClub ? clubTrust(s, coachClub) : m.level;
    return {
      role: m.role,
      level,
      label: coachClub ? standingLabel(level) : relationshipLabel(m.level),
      standing: !!coachClub,
      cost: m.cost,
      city: m.city ? { id: m.city, name: s.cities[m.city]!.name } : undefined,
      countryName: s.countries[m.country]!.name,
      inPlace: m.inPlace,
      requiredReputation: m.requiredReputation,
      allowed: m.allowed,
      recentlyMet: m.recentlyMet,
      colleague: m.colleague,
      firstMeeting: m.firstMeeting,
      metToday: metToday(s, target.id),
    };
  }

  private liveView(p: Player): LiveView | null {
    const s = this.s;
    const opt = nextLiveOption(s, p);
    if (!opt) return null;
    const home = opt.fixture.homeId === p.clubId;
    const opponent = s.clubs[home ? opt.fixture.awayId : opt.fixture.homeId]!;
    return {
      date: opt.fixture.date,
      opponent: badge(opponent),
      home,
      venue: { id: opt.venue, name: s.cities[opt.venue]!.name },
      daysAway: opt.daysAway,
      ticket: opt.ticket,
      inPlace: s.scout?.location === opt.venue,
    };
  }

  private playerRow(p: Player, club?: Club): PlayerRow {
    const nat = this.s.countries[p.nationality]!;
    const f = fog(this.s, p);
    return {
      id: p.id,
      name: `${p.firstName} ${p.lastName}`,
      age: ageOn(p.birthDate, this.s.date),
      nationality: { id: nat.id, name: nat.name },
      position: p.naturalPosition,
      ovr: estimate(f.ovr),
      ovrRange: f.ovr,
      knowledge: f.level,
      potential: f.potential,
      prodigy: f.prodigy,
      inPool: !!this.s.pool[p.id],
      value: p.value,
      wage: p.wage,
      expectedWage: p.clubId ? undefined : freeAgentWage(this.s, p),
      contractUntil: p.contractUntil,
      portraitSeed: p.portraitSeed,
      isCaptain: (club ?? (p.clubId ? this.s.clubs[p.clubId] : undefined))?.captainId === p.id,
      stats: statLine(p.stats),
      injury: p.injury && p.injury.until > this.s.date ? p.injury.description : undefined,
      club: p.clubId ? badge(this.s.clubs[p.clubId]!) : undefined,
      openDeal: this.openDeal(p.id),
      newArrivalUntil: isNewArrival(p, this.s.date) ? settledOn(p) : undefined,
      rumour: (() => {
        const r = latestAbout(this.s, p.id);
        return r && { headline: storyLine(this.s, r).headline, read: yourRead(this.s, r) };
      })(),
      seenOn: seenOn(this.s, p),
      seenMonthsAgo: (() => {
        const on = seenOn(this.s, p);
        return on === undefined ? undefined : Math.floor((this.s.date - on) / 30);
      })(),
      freshness: freshness(this.s, p),
      staleReason: this.s.knowledge[p.id]?.stale,
      catchUp: (() => {
        if (!this.s.scout) return undefined;
        const v = videoCheck(this.s, p);
        return v.ok && v.catchUp ? v.cost : undefined;
      })(),
    };
  }

  /** Your negotiating or agreed deal for this player (newest first). */
  private openDeal(id: PlayerId): PlayerRow['openDeal'] {
    const d = this.s.deals.find((x) => x.playerId === id && (x.stage === 'negotiating' || x.stage === 'agreed'));
    return d ? { club: this.s.clubs[d.clubId]?.name ?? 'a club', stage: d.stage as 'negotiating' | 'agreed' } : undefined;
  }

  getPlayer(id: PlayerId): PlayerView | null {
    const s = this.s;
    const p = s.players[id];
    if (!p) return null; // retired
    const club = p.clubId ? s.clubs[p.clubId] : undefined;
    const nat = s.countries[p.nationality]!;
    const f = fog(s, p);
    return {
      id: p.id,
      firstName: p.firstName,
      lastName: p.lastName,
      age: ageOn(p.birthDate, s.date),
      birthDate: p.birthDate,
      nationality: { id: nat.id, name: nat.name },
      heightCm: p.heightCm,
      foot: p.foot,
      naturalPosition: p.naturalPosition,
      ovr: estimate(f.ovr),
      ovrRange: f.ovr,
      positionRatings: POSITIONS.map((pos) => ({ position: pos, ovr: f.positions[pos], familiarity: p.positions[pos] ?? 0 })),
      attributes: f.attributes,
      knowledge: f.level,
      seen: (() => {
        const on = seenOn(s, p);
        return on === undefined ? undefined : { on, monthsAgo: Math.floor((s.date - on) / 30), freshness: freshness(s, p)!, reason: s.knowledge[p.id]?.stale };
      })(),
      potential: f.potential,
      prodigy: f.prodigy,
      traits: f.traits,
      settling: isSettling(p, s.date)
        ? {
            daysLeft: p.settling!.until - s.date,
            penaltyPct: Math.round(settlePenalty(p, s.date) * 100),
            aftercare: aftercareCheck(s, p),
          }
        : undefined,
      character: (() => {
        const c = characterView(s, p);
        return { known: c.known.map(traitView), total: c.met || f.level >= TRAITS_REVEAL_LEVEL ? c.total : undefined };
      })(),
      inPool: !!s.pool[p.id],
      starred: !!s.pool[p.id]?.starred,
      video: s.scout ? { ...videoCheck(s, p), gain: Math.max(0, Math.min(videoGain(s), VIDEO_KNOWLEDGE_CAP - f.level)) } : undefined,
      meeting: s.scout ? this.meetingView({ kind: 'player', id: p.id }) : null,
      live: s.scout ? this.liveView(p) : null,
      rivalInterest: this.rivalInterest(p.id),
      assistantReport: s.pool[p.id]?.report && { by: s.pool[p.id]!.report!.by, rating: s.pool[p.id]!.report!.rating, date: s.pool[p.id]!.report!.date },
      representation: this.representationView(p),
      mandate: this.mandateBadge(p),
      value: p.value,
      wage: p.wage,
      contractUntil: p.contractUntil,
      club: club && { ...badge(club), leagueName: s.leagues[club.leagueId]!.name, countryName: s.countries[club.countryId]!.name },
      isFreeAgent: !club,
      portraitSeed: p.portraitSeed,
      isCaptain: club?.captainId === p.id,
      stats: {
        ...statLine(p.stats),
        starts: p.stats.starts,
        minutes: p.stats.minutes,
        tackles: p.stats.tackles,
        cleanSheets: p.stats.cleanSheets,
        captaincies: p.stats.captaincies,
        motm: p.stats.motm,
      },
      history: [...p.history].reverse().map((h) => ({
        ...statLine(h),
        season: seasonLabel(h.season),
        club: h.clubId && s.clubs[h.clubId] ? badge(s.clubs[h.clubId]!) : undefined,
      })),
      injury: p.injury && p.injury.until > s.date ? p.injury : undefined,
    };
  }

  getFreeAgents(countryId: CountryId): PlayerRow[] {
    return this.s.freeAgents
      .map((pid) => this.s.players[pid]!)
      .filter((p) => p.nationality === countryId)
      .map((p) => this.playerRow(p))
      .sort((a, b) => b.ovr - a.ovr);
  }
}

function searchSummary(r: SearchRecord): SearchSummary {
  return {
    id: r.id,
    label: r.label,
    startedOn: r.startedOn,
    completedOn: r.completedOn,
    cost: r.cost,
    days: r.days,
    matched: r.matched,
    resultCount: r.results.length,
    alreadyInPool: r.alreadyInPool ?? 0,
    filters: r.filters,
  };
}

function statLine(st: SeasonStats): StatLine {
  return { apps: st.apps, goals: st.goals, assists: st.assists, avgRating: st.apps ? Math.round((st.ratingSum / st.apps) * 100) / 100 : undefined };
}

function badge(c: Club): ClubBadge {
  return { id: c.id, name: c.name, shortName: c.shortName, tier: c.tier, colors: c.colors, crest: c.crest, kit: c.kit };
}

export type EngineApi = Engine;
