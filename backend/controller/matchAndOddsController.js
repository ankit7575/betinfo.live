/* eslint-disable no-console */
const axios = require('axios');

const User = require("../models/userModel");
const { Sport, Competition, Match } = require("../models/matchlistandodsmodels");
const ErrorHandler = require("../utils/errorhandler");
const catchAsyncErrors = require("../middleware/catchAsyncErrors");
const { calculateUserOdds } = require('../models/calculateUserOdds');

/* -------------------------------------------------------------------------- */
/*                                   Config                                   */
/* -------------------------------------------------------------------------- */

const BASE_URL = process.env.PROVIDER_BASE_URL || 'http://172.105.54.97:8085';
const PLAYMATE_URL = process.env.PLAYMATE_URL || '';
const PLAYMATE_TOKEN = process.env.PLAYMATE_TOKEN || '';

async function getJSON(path, params = {}, timeout = 12000) {
  const url = `${BASE_URL}${path}`;
  const { data } = await axios.get(url, { params, timeout });
  return data;
}

/* -------------------------------------------------------------------------- */
/*                          Admin match-field updaters                         */
/* -------------------------------------------------------------------------- */

// Admin: Update only the 'selected' status
const updateMatchSelectedStatus = async (req, res) => {
  try {
    const { eventId, selected } = req.body;
    if (typeof selected !== "boolean") {
      return res.status(400).json({ success: false, message: "'selected' must be boolean" });
    }
    const match = await Match.findOneAndUpdate(
      { eventId },
      { $set: { selected } },
      { new: true }
    );
    if (!match) {
      return res.status(404).json({ success: false, message: "Match not found" });
    }
    return res.json({ success: true, data: match });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Update only the 'adminStatus' field
const updateMatchAdminStatus = async (req, res) => {
  try {
    const { eventId, adminStatus } = req.body;
    if (typeof adminStatus !== "string") {
      return res.status(400).json({ success: false, message: "'adminStatus' must be string" });
    }
    const match = await Match.findOneAndUpdate(
      { eventId },
      { $set: { adminStatus } },
      { new: true }
    );
    if (!match) {
      return res.status(404).json({ success: false, message: "Match not found" });
    }
    return res.json({ success: true, data: match });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/* ------------------------------ Number helper ----------------------------- */

function toNumberSafe(v, fallback = 0) {
  if (v === null || v === undefined) return fallback;
  const s = String(v).replace(/[^0-9.]/g, '');
  if (s === '') return fallback;
  const n = Number(s);
  return Number.isFinite(n) ? n : fallback;
}

/* -------------------------------------------------------------------------- */
/*             Your new P&L calculator + amount helpers (as requested)        */
/* -------------------------------------------------------------------------- */

const getNetProfitInput = (runners, matchRunners, amount) => {
  const selection_ids = [];
  const history = [];
  matchRunners?.map(runner => {
    selection_ids.push(parseInt(runner.runnerId ? runner.runnerId : runner.selectionId));
  });

  runners?.map((runnerOdd) =>
    runnerOdd.layingHistory?.map((tipHistory) => {
      history.push({
        selection_id : parseInt(runnerOdd.selectionId),
        side : tipHistory.odds?.back ? "Back" : tipHistory.odds?.lay ? "Lay" : "",
        odd : parseFloat(tipHistory.odds?.back ?? tipHistory.odds?.lay ?? 0),
        // keep decimals (tiny polish)
        amount : parseFloat(tipHistory.Ammount?.back ?? tipHistory.Ammount?.lay ?? 0),
      });
    })
  );

  const input = {
    // keep decimals (tiny polish)
    investment_limit: parseFloat(amount),
    selection_ids: selection_ids,
    history: history,
  };
  return input;
};

const getNetProfit = async ({runners, matchRunners, tip, amount}) => {
  try {
    const input = getNetProfitInput(runners, matchRunners, amount);
    if (tip) {
      input.history.push(tip);
    }
    const apiUrl = `${PLAYMATE_URL}netProfit`;
    const { data } = await axios.post(
      apiUrl,
      input,
      {
        headers: {
          Authorization: `Bearer ${PLAYMATE_TOKEN}`,
        },
      }
    );
    return Array.isArray(data) && data.length > 0 ? data : null;
  } catch (e) {
    console.error(e.message);
    return null;
  }
};

const getAmount = async ({side, odd, investmentLimit = 0}) => {
  if (!side || !odd) {
    return 0;
  }
  try {
    const apiUrl = `${PLAYMATE_URL}getAmount`;
    const response = await axios.post(
      apiUrl,
      {
        investment_limit: parseInt(investmentLimit),
        side: side,
        odd: parseFloat(odd),
      },
      {
        headers: {
          Authorization: `Bearer ${PLAYMATE_TOKEN}`,
        }
      }
    );
    return response?.data?.amount || 0;
  } catch (e) {
    console.error(e.message);
    return 0;
  }
};

/** Build a map {selectionId: net} from calculator output of various shapes */
function buildNetMap(netResult, selectionIdsOrder = []) {
  const map = {};
  if (!netResult) return map;

  const flat = Array.isArray(netResult) ? netResult.flat(Infinity) : [netResult];

  // Collect object entries first
  for (const item of flat) {
    if (item && typeof item === 'object') {
      const sid = toNumberSafe(item.selection_id ?? item.selectionId ?? item.id, NaN);
      const val = [item.net, item.pnl, item.profit, item.value, item.amount, item.result]
        .map(Number)
        .find(Number.isFinite);
      if (Number.isFinite(sid) && Number.isFinite(val)) {
        map[sid] = val;
      }
    }
  }

  // If purely numeric array, align by selection_ids order
  if (Object.keys(map).length === 0) {
    const numeric = flat.map(Number).filter(Number.isFinite);
    if (numeric.length && selectionIdsOrder.length) {
      for (let i = 0; i < Math.min(numeric.length, selectionIdsOrder.length); i++) {
        const sid = Number(selectionIdsOrder[i]);
        if (Number.isFinite(sid)) map[sid] = numeric[i];
      }
    } else if (numeric.length) {
      // Best effort: assign indices starting from 1
      numeric.forEach((v, i) => { map[i + 1] = v; });
    }
  }

  return map;
}

/* -------------------------------------------------------------------------- */
/*                         In-memory store & helpers                           */
/* -------------------------------------------------------------------------- */

const tempStore = {};
const runnerCache = {};
const intervalTimers = {};

const setMatchInTempStore = (eventId, matchData) => {
  if (!eventId || !matchData) return;
  tempStore[eventId] = matchData;
};
const getMatchFromTempStore = (eventId) => tempStore[eventId] || null;

const setRunnerInTempStore = (eventId, selectionId, runnerData) => {
  if (!eventId || !selectionId || !runnerData) return;
  const key = `${eventId}-${selectionId}`;
  runnerCache[key] = { data: runnerData, timestamp: Date.now() };
};

const clearMatchCache = (eventId) => {
  if (!eventId) return;

  const timers = intervalTimers[eventId];
  if (timers?.oddsInterval) clearInterval(timers.oddsInterval);
  if (timers?.scoreInterval) clearInterval(timers.scoreInterval);
  delete intervalTimers[eventId];

  delete tempStore[eventId];
  Object.keys(runnerCache).forEach(key => {
    if (key.startsWith(`${eventId}-`)) delete runnerCache[key];
  });
};

/* -------------------------------------------------------------------------- */
/*                        Name cleaning / team extraction                      */
/* -------------------------------------------------------------------------- */

const cleanEventName = (name) =>
  String(name || '')
    .replace(/^\s*live\s*-\s*/i, '')
    .trim();

const parseTeamNamesFromEvent = (eventName) => {
  if (!eventName) return [];
  const s = cleanEventName(eventName);
  const parts = s.split(/\s+v(?:s|\.)?\s+/i);
  if (parts.length >= 2) {
    const left = parts[0].trim();
    const right = parts[1].trim();
    if (left && right) return [left, right];
  }
  const atParts = s.split(/\s+@\s+/);
  if (atParts.length === 2) {
    const home = atParts[1].trim();
    const away = atParts[0].trim();
    if (home && away) return [away, home];
  }
  return [];
};

const isGenericRunnerName = (name) =>
  !name || /^runner\s*\d+$/i.test(String(name).trim());

const assignTeamNamesToRunners = (runners = [], eventName = '') => {
  if (!Array.isArray(runners) || runners.length === 0) return runners;
  const teams = parseTeamNamesFromEvent(eventName);
  if (teams.length < 2) return runners;

  const res = runners.map(r => ({ ...r }));
  const order = res
    .map((r, i) => ({ i, sp: r.sortPriority != null ? Number(r.sortPriority) : i }))
    .sort((a, b) => a.sp - b.sp)
    .map(x => x.i);

  const findDrawIdx = () =>
    res.findIndex(r => /draw/i.test(String(r.runnerName || r.selectionName || r.name || '')));

  const setNameIfGeneric = (idx, nm) => {
    if (idx == null || idx < 0 || idx >= res.length) return;
    const current = res[idx].runnerName || res[idx].selectionName || res[idx].name;
    if (isGenericRunnerName(current)) res[idx].runnerName = nm;
  };

  if (res.length === 2) {
    setNameIfGeneric(order[0], teams[0]);
    setNameIfGeneric(order[1], teams[1]);
    return res;
  }

  if (res.length === 3) {
    let dIdx = findDrawIdx();
    if (dIdx < 0) dIdx = order[1];
    const teamSlots = order.filter(i => i !== dIdx);
    setNameIfGeneric(teamSlots[0], teams[0]);
    if (dIdx >= 0) setNameIfGeneric(dIdx, 'Draw');
    setNameIfGeneric(teamSlots[1], teams[1]);
    return res;
  }

  setNameIfGeneric(order[0], teams[0]);
  setNameIfGeneric(order[1], teams[1]);
  return res;
};

/* -------------------------------------------------------------------------- */
/*                           Sport / market helpers                            */
/* -------------------------------------------------------------------------- */

const CORE_SPORT_NAMES = ['cricket', 'tennis', 'football', 'soccer'];
const CORE_SPORT_ID_FALLBACK = new Set(['1', '2', '4']); // 1: Soccer, 2: Tennis, 4: Cricket

async function isCoreSport(sportId, sportNameFromMatch = null) {
  const name = (sportNameFromMatch || '').toString().toLowerCase();
  if (name) {
    if (CORE_SPORT_NAMES.some(n => name.includes(n))) return true;
  } else if (sportId) {
    try {
      const s = await Sport.findOne({ sportId: String(sportId) }).lean();
      const nm = (s?.sportName || '').toLowerCase();
      if (nm && CORE_SPORT_NAMES.some(n => nm.includes(n))) return true;
    } catch { /* ignore */ }
    if (CORE_SPORT_ID_FALLBACK.has(String(sportId))) return true;
  }
  return false;
}

function pickPreferredMarketName(isCore) {
  return isCore ? 'match odds' : 'moneyline';
}

/* Synonyms for default H2H market (ALL LOWERCASE!) */
const MARKET_NAME_ALIASES = [
  'match odds',
  'regular time match odds',
  'match odds including tie',
  'moneyline',
  'h2h',
  'winner',
  'match winner',
  'fulltime result',
  'to win match',
];

const normalizeLower = (s) => String(s || '').toLowerCase();

function pickMarketFromList(markets = [], preferCore = false) {
  if (!Array.isArray(markets) || markets.length === 0) return null;

  const preferred = normalizeLower(pickPreferredMarketName(preferCore));
  const byPreferred = markets.find(m => normalizeLower(m.marketName) === preferred);
  if (byPreferred) return byPreferred;

  const byAlias = markets.find(m => MARKET_NAME_ALIASES.includes(normalizeLower(m.marketName)));
  return byAlias || markets[0];
}

/** Try markets with AND without sportid on both endpoints */
async function fetchMarketsList({ eventId, sportId, timeout = 8000 }) {
  const tries = [
    () => getJSON("/api/new/getMarketsList", { EventID: eventId, sportid: sportId }, timeout),
    () => getJSON("/api/new/getMarketsList", { EventID: eventId }, timeout),
    () => getJSON("/api/new/geMarketsList",  { EventID: eventId, sportid: sportId }, timeout),
    () => getJSON("/api/new/geMarketsList",  { EventID: eventId }, timeout),
  ];

  for (const t of tries) {
    try {
      const data = await t();
      if (Array.isArray(data) && data.length) return data;
    } catch { /* try next */ }
  }
  return [];
}

/* ------------------------------ Odds helpers ------------------------------ */

function levelToPriceSize(level) {
  if (!level && level !== 0) return null;
  if (Array.isArray(level) && level.length >= 2) {
    const price = Number(level[0]); const size = Number(level[1]);
    if (Number.isFinite(price) && Number.isFinite(size)) return { price, size };
    return null;
  }
  if (typeof level === 'object') {
    const price = Number(level.price ?? level.odds ?? level.Odds ?? level[0]);
    const size  = Number(level.size  ?? level.volume ?? level.Stake ?? level[1] ?? 0);
    if (Number.isFinite(price)) return { price, size: Number.isFinite(size) ? size : 0 };
    return null;
  }
  const price = Number(level);
  if (Number.isFinite(price)) return { price, size: 0 };
  return null;
}

function extractBooksFromRunner(r) {
  const ex = r?.ex || r?.exchange || {};
  let atb = ex.availableToBack ?? r.availableToBack ?? r.AvailableToBack ?? r.ATB ?? r.atb ?? r.batb;
  let atl = ex.availableToLay  ?? r.availableToLay  ?? r.AvailableToLay  ?? r.ATL ?? r.atl ?? r.batl;

  const toBook = (src) => {
    if (!src) return [];
    if (!Array.isArray(src)) src = [src];
    const out = [];
    for (const lv of src) {
      if (Array.isArray(lv)) {
        if (Array.isArray(lv[0])) {
          for (const inner of lv) {
            const ps = levelToPriceSize(inner);
            if (ps) out.push(ps);
          }
        } else {
          const ps = levelToPriceSize(lv);
          if (ps) out.push(ps);
        }
      } else {
        const ps = levelToPriceSize(lv);
        if (ps) out.push(ps);
      }
    }
    return out;
  };

  let availableToBack = toBook(atb);
  let availableToLay  = toBook(atl);

  if ((!availableToBack.length) && (r.back != null || r.Back != null)) {
    const ps = levelToPriceSize(r.back ?? r.Back);
    if (ps) availableToBack = [ps];
  }
  if ((!availableToLay.length) && (r.lay != null || r.Lay != null)) {
    const ps = levelToPriceSize(r.lay ?? r.Lay);
    if (ps) availableToLay = [ps];
  }

  return {
    availableToBack,
    availableToLay
  };
}

function normalizeOddsBlock(raw, marketId) {
  let block = null;

  if (Array.isArray(raw)) {
    block = raw.find(m => String(m.marketId) === String(marketId)) || raw[0];
  } else if (raw && typeof raw === 'object') {
    if (Array.isArray(raw.result)) {
      block = raw.result.find(m => String(m.marketId) === String(marketId)) || raw.result[0];
    } else if (raw[String(marketId)]) {
      block = raw[String(marketId)];
    } else if (raw.marketId) {
      block = raw;
    } else {
      const values = Object.values(raw);
      if (values.length && typeof values[0] === 'object') block = values[0];
    }
  }

  if (!block) return null;

  if (!Array.isArray(block.runners) && Array.isArray(block.selections)) {
    block.runners = block.selections;
  }
  if (!Array.isArray(block.runners) && Array.isArray(block.RunnerDetails)) {
    block.runners = block.RunnerDetails;
  }

  if (!Array.isArray(block.runners)) {
    block.runners = [];
  }

  block.runners = block.runners.map(r => {
    const selectionId =
      r.selectionId ?? r.id ?? r.selection_id ?? r.selectionID ?? r.SelectionId ?? r.SelectionID;
    let runnerName = r.runnerName ?? r.selectionName ?? r.name ?? r.RunnerName ?? null;
    if (runnerName && isGenericRunnerName(runnerName)) runnerName = null;

    const { availableToBack, availableToLay } = extractBooksFromRunner(r);
    const lastPriceTraded =
      Number(r.lastPriceTraded ?? r.lastTradedPrice ?? r.ltp ?? r.LTP ?? 0) || 0;

    return {
      ...r,
      selectionId,
      runnerName: runnerName ?? `Runner ${selectionId}`,
      ex: { availableToBack, availableToLay },
      availableToBack,
      availableToLay,
      lastPriceTraded,
    };
  });

  return block;
}

/* -------------------------------------------------------------------------- */
/*                              Smart status logic                             */
/* -------------------------------------------------------------------------- */

const SPORT_LIVE_WINDOWS_HOURS = {
  '4': 8,
  default: 3
};

function computeStatusSmart({ openDate, sportId, markets, oddsData }) {
  const now = new Date();
  const start = new Date(openDate || Date.now());
  if (Number.isNaN(start.getTime())) return "Upcoming";

  const marketStatus = String(oddsData?.status || "").toUpperCase();
  const inplay = oddsData?.inplay === true;

  if (["CLOSED","SETTLED","VOID","SUSPENDED"].includes(marketStatus)) return "Ended";
  if (inplay) return "In Progress";
  if (marketStatus === "OPEN") {
    if (now < start) return "Upcoming";
    return "In Progress";
  }

  const hours = SPORT_LIVE_WINDOWS_HOURS[String(sportId)] ?? SPORT_LIVE_WINDOWS_HOURS.default;
  if (now < start) return "Upcoming";
  const end = new Date(start.getTime() + hours * 60 * 60 * 1000);
  return now < end ? "In Progress" : "Ended";
}

const statusToWire = (smart) => {
  const s = String(smart || "").toLowerCase();
  if (s.includes("progress")) return "live";
  if (s.includes("upcoming")) return "upcoming";
  return "ended";
};

/* -------------------------------------------------------------------------- */
/*                              Provider listing                               */
/* -------------------------------------------------------------------------- */

const providerListEventTypes = catchAsyncErrors(async (req, res) => {
  const sync = String(req.query.sync || '0') === '1';

  const raw = await getJSON('/api/v2/fetch_data', { Action: 'listEventTypes' });
  if (!Array.isArray(raw)) {
    return res.status(500).json({ ok: false, error: 'Unexpected provider response', raw });
  }

  const rows = raw.map(r => ({
    sportId: String(r?.eventType?.id || ''),
    sportName: String(r?.eventType?.name || ''),
    marketCount: Number(r?.marketCount || 0),
  })).filter(r => r.sportId && r.sportName);

  if (sync) {
    for (const s of rows) {
      await Sport.updateOne(
        { sportId: s.sportId },
        { $set: { sportName: s.sportName, marketCount: s.marketCount } },
        { upsert: true }
      );
    }
  }

  return res.json({ ok: true, count: rows.length, rows, synced: sync });
});

const providerGetCompetitions = catchAsyncErrors(async (req, res) => {
  const sportId = String(req.query.sportId || req.query.id || '');
  const sync = String(req.query.sync || '0') === '1';
  if (!sportId) {
    return res.status(400).json({ ok: false, error: 'sportId is required' });
  }

  const raw = await getJSON('/api/new/getCompetitions', { id: sportId });
  if (!Array.isArray(raw)) {
    return res.status(500).json({ ok: false, error: 'Unexpected provider response', raw });
  }

  const rows = raw.map(c => ({
    competitionId: String(c?.competition?.id || ''),
    competitionName: String(c?.competition?.name || ''),
    competitionRegion: String(c?.competitionRegion || ''),
    sportId,
  })).filter(x => x.competitionId && x.competitionName);

  if (sync) {
    const sportDoc = await Sport.findOne({ sportId }).lean();
    const sportName = sportDoc?.sportName;

    for (const c of rows) {
      await Competition.updateOne(
        { competitionId: c.competitionId, sportId },
        {
          $set: {
            competitionName: c.competitionName,
            competitionRegion: c.competitionRegion,
            sportId,
            ...(sportName ? { sportName } : {}),
          }
        },
        { upsert: true }
      );
    }
  }

  return res.json({ ok: true, count: rows.length, rows, synced: sync });
});

/* -------------------------------------------------------------------------- */
/*                                Get Matches                                  */
/* -------------------------------------------------------------------------- */

const getMatches = catchAsyncErrors(async (req, res) => {
  const { sportId } = req.params;
  if (!sportId) {
    return res.status(400).json({ success: false, message: "sportId param is required" });
  }

  const maxComps        = Math.max(1, parseInt(req.query.maxComps ?? 25));
  const maxEvents       = Math.max(1, parseInt(req.query.maxEvents ?? 200));
  const maxTotal        = Math.max(1, parseInt(req.query.maxTotal ?? 500));
  const concurrency     = Math.max(1, parseInt(req.query.concurrency ?? 6));
  const providerTimeout = Math.max(2000, parseInt(req.query.providerTimeout ?? 8000));

  const statusArg = String(req.query.status || "live,upcoming,ended")
    .split(",")
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
  const statusSet = new Set(statusArg.length ? statusArg : ["live","upcoming","ended"]);

  const includeNoOdds = String(req.query.includeNoOdds || "1") === "1";

  const from = req.query.from ? new Date(req.query.from) : null;
  const to   = req.query.to   ? new Date(req.query.to)   : null;

  const mapLimit = async (items, limit, iterator) => {
    const results = [];
    let i = 0;
    const workers = new Array(Math.min(limit, items.length)).fill(null).map(async () => {
      while (i < items.length) {
        const idx = i++;
        try {
          results[idx] = await iterator(items[idx], idx);
        } catch {
          results[idx] = undefined;
        }
      }
    });
    await Promise.all(workers);
    return results;
  };

  let competitions = await Competition.find({ sportId: String(sportId) })
    .select({ competitionId: 1, competitionName: 1, competitionRegion: 1, competition: 1, sportName: 1, _id: 0 })
    .lean();

  if (!competitions.length) {
    try {
      const raw = await getJSON("/api/new/getCompetitions", { id: sportId }, providerTimeout);
      if (Array.isArray(raw)) {
        competitions = raw.map(c => ({
          competitionId: String(c?.competition?.id || ""),
          competitionName: String(c?.competition?.name || ""),
          competitionRegion: String(c?.competitionRegion || ""),
          sportName: undefined,
        })).filter(x => x.competitionId);
      }
    } catch {}
  }

  if (!competitions.length) {
    return res.status(200).json({
      success: true,
      message: "No competitions found (DB empty and provider returned none).",
      data: [],
    });
  }

  const coreSport = await isCoreSport(String(sportId));
  const compsToProcess = competitions.slice(0, maxComps);

  const findPreferredMarketId = async (eventId) => {
    try {
      const arr = await fetchMarketsList({ eventId, sportId, timeout: providerTimeout });
      const preferredName = pickPreferredMarketName(coreSport);
      const m = (arr || []).find(
        x => String(x.marketName || '').toLowerCase() === preferredName
      ) || (arr || [])[0];
      return { marketId: m?.marketId ? String(m.marketId) : null, marketsList: arr };
    } catch {
      return { marketId: null, marketsList: [] };
    }
  };

  const fetchOddsBlock = async (marketId) => {
    try {
      if (coreSport) {
        const raw = await getJSON('/api/new/GetMarketOdds', { market_id: marketId }, providerTimeout);
        return normalizeOddsBlock(raw, marketId);
      }
      const raw = await getJSON('/api/v2/othersports', { marketids: marketId }, providerTimeout);
        return normalizeOddsBlock(raw, marketId);
    } catch {
      return null;
    }
  };

  const validMatches = [];
  let totalPushed = 0;
  let aborted = false;

  await mapLimit(compsToProcess, Math.min(concurrency, 8), async (comp) => {
    if (aborted) return;

    let events = [];
    try {
      const evRaw = await getJSON("/api/new/getEvents", { sid: comp.competitionId, sportid: sportId }, providerTimeout);
      if (Array.isArray(evRaw)) events = evRaw.slice(0, maxEvents);
    } catch {}

    if (!events.length) return;

    await mapLimit(events, concurrency, async (item) => {
      if (aborted) return;
      if (totalPushed >= maxTotal) { aborted = true; return; }

      const ev = item?.event || {};
      const eventId = String(ev.id || "");
      if (!eventId) return;

      const openDate = ev.openDate ? new Date(ev.openDate) : null;
      if (from && openDate && openDate < from) return;
      if (to   && openDate && openDate > to)   return;

      let marketsList = [];
      let marketId = null;
      try {
        const m = await findPreferredMarketId(eventId);
        marketsList = m.marketsList || [];
        marketId = m.marketId;
      } catch {}

      let oddsBlock = null;
      if (marketId) oddsBlock = await fetchOddsBlock(marketId);

      const smart = computeStatusSmart({
        openDate,
        sportId,
        markets: marketsList,
        oddsData: oddsBlock
      });
      const wire = statusToWire(smart);
      if (!statusSet.has("all") && !statusSet.has(wire)) return;

      let allow = includeNoOdds;
      if (marketId && !allow) {
        const runners = oddsBlock?.runners || [];
        const ok = runners.some(r =>
          (r?.ex?.availableToBack && r.ex.availableToBack.length) ||
          (r?.ex?.availableToLay  && r.ex.availableToLay.length)
        );
        allow = ok;
      }
      if (!allow) return;

      let matchRunners = [];
      try {
        if (marketId) {
          if (coreSport) {
            let gr = null;
            try {
              gr = await getJSON("/api/new/getRunners", { MarketID: marketId, sportid: sportId }, providerTimeout);
            } catch {
              gr = await getJSON("/api/new/gerunners", { MarketID: marketId, sportid: sportId }, providerTimeout);
            }
            const block = Array.isArray(gr) ? gr[0] : null;
            if (block?.runners?.length) {
              matchRunners = block.runners.map(r => ({
                runnerId: String(r.selectionId),
                selectionId: r.selectionId,
                runnerName: r.runnerName,
                sortPriority: r.sortPriority ?? null,
              }));
            }
          } else if (oddsBlock?.runners?.length) {
            const withTeams = assignTeamNamesToRunners(oddsBlock.runners, ev.name);
            matchRunners = withTeams.map(r => ({
              runnerId: String(r.selectionId),
              selectionId: r.selectionId,
              runnerName: r.runnerName || r.selectionName || r.name || `Runner ${r.selectionId}`,
              sortPriority: r.sortPriority ?? null,
            }));
          }
        }
      } catch {}

      if ((!matchRunners || !matchRunners.length) && ev?.name) {
        const teams = parseTeamNamesFromEvent(ev.name);
        if (teams.length === 2) {
          matchRunners = [
            { selectionId: 1, runnerId: '1', runnerName: teams[0] },
            { selectionId: 2, runnerId: '2', runnerName: teams[1] },
          ];
        }
      }

      let matchDoc = await Match.findOne({ eventId });

      if (!matchDoc) {
        const preferredName = pickPreferredMarketName(coreSport);
        const doc = new Match({
          eventId,
          eventName: cleanEventName(ev.name) || null,
          competitionName: comp.competitionName || null,
          competitionId: comp.competitionId,
          sportId: String(sportId),
          sportName: comp.sportName || undefined,
          matchRunners: (matchRunners || []).map(r => ({
            runnerId: String(r.selectionId ?? r.runnerId),
            runnerName: r.runnerName,
          })),
          markets: (marketsList || []).map(m => ({
            marketId: String(m.marketId),
            marketName: m.marketName,
          })),
          openDate: openDate || new Date(),
          selected: true,
          adminStatus: "",
          preferredMarket: preferredName,
          status: smart,
        });

        try {
          matchDoc = await doc.save();
        } catch {
          return;
        }
      } else {
        if (matchRunners?.length && (!matchDoc.matchRunners?.length)) {
          matchDoc.matchRunners = matchRunners.map(r => ({
            runnerId: String(r.selectionId ?? r.runnerId),
            runnerName: r.runnerName,
          }));
        }
        if (marketsList?.length) {
          matchDoc.markets = marketsList.map(m => ({
            marketId: String(m.marketId),
            marketName: m.marketName,
          }));
        }
        matchDoc.status = smart;
        if (matchDoc.eventName) matchDoc.eventName = cleanEventName(matchDoc.eventName);
        try { await matchDoc.save(); } catch {}
      }

      validMatches.push(matchDoc.toObject ? matchDoc.toObject() : matchDoc);
      totalPushed++;
      if (totalPushed >= maxTotal) aborted = true;
    });
  });

  const sortKey = (m) => {
    const smart = m.status || computeStatusSmart({ openDate: m.openDate, sportId: m.sportId, markets: m.markets, oddsData: null });
    const rank = smart === "In Progress" ? 0 : smart === "Upcoming" ? 1 : 2;
    return `${rank}-${new Date(m.openDate || Date.now()).getTime()}`;
  };
  validMatches.sort((a,b) => (sortKey(a) < sortKey(b) ? -1 : 1));

  return res.status(200).json({
    success: true,
    message: `${validMatches.length} ${statusArg.join(",") || "live,upcoming,ended"} matches returned.`,
    data: validMatches,
  });
});

const listMatches = catchAsyncErrors(async (req, res) => {
  const {
    sportId, competitionId, selected, from, to,
    page = 1, limit = 100,
  } = req.query;

  const q = {};

  if (sportId) {
    const ids = String(sportId).split(',').map(s => s.trim());
    q.sportId = { $in: ids };
  }
  if (competitionId) {
    const cids = String(competitionId).split(',').map(s => s.trim());
    q.competitionId = { $in: cids };
  }
  if (typeof selected !== 'undefined') {
    if (String(selected).toLowerCase() === 'true') q.selected = true;
    if (String(selected).toLowerCase() === 'false') q.selected = false;
  }
  if (from || to) {
    q.openDate = {};
    if (from) q.openDate.$gte = new Date(from);
    if (to) q.openDate.$lte = new Date(to);
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const pageSize = Math.min(500, Math.max(1, parseInt(limit, 10) || 100));

  const [rows, total] = await Promise.all([
    Match.find(q).sort({ openDate: 1 }).skip((pageNum - 1) * pageSize).limit(pageSize).lean(),
    Match.countDocuments(q),
  ]);

  rows.forEach(r => { if (r.eventName) r.eventName = cleanEventName(r.eventName); });

  return res.json({
    ok: true,
    total,
    page: pageNum,
    pages: Math.ceil(total / pageSize),
    count: rows.length,
    rows,
  });
});

/* -------------------------------------------------------------------------- */
/*                 Live odds streamer (Provider only; no trovetown)            */
/* -------------------------------------------------------------------------- */

const getBetfairOddsForRunner = catchAsyncErrors(async (req, res, next) => {
  const { eventId } = req.params;
  const userId = req.query?.userId;
  const io = req.app.get("io");

  if (!eventId) return next(new ErrorHandler("Event ID is required", 400));
  console.log("📊 Start Betfair odds stream for eventId:", eventId, "userId:", userId || "(none)");

  if (intervalTimers[eventId]?.oddsInterval) {
    clearInterval(intervalTimers[eventId].oddsInterval);
  }

  const ensurePreferredMarket = async () => {
    const match = await Match.findOne({ eventId }).lean();
    if (!match) throw new Error("Match not found");

    let markets = Array.isArray(match.markets) ? match.markets : [];
    if ((!markets || markets.length === 0) && match.marketId) {
      markets = [{ marketId: String(match.marketId), marketName: match.marketName || "Match Odds" }];
    }
    if (!markets.length) {
      const fetched = await fetchMarketsList({ eventId, sportId: match.sportId, timeout: 10000 });
      if (fetched.length) {
        markets = fetched.map((x) => ({ marketId: String(x.marketId), marketName: x.marketName }));
        try {
          await Match.updateOne({ eventId }, { $set: { markets } });
        } catch {}
      }
    }

    const coreBySport = await isCoreSport(match.sportId, match.sportName);
    const preferred = pickMarketFromList(markets, coreBySport);
    if (!preferred?.marketId)
      throw new Error("No suitable market found (Match Odds / Regular Time Match Odds / Moneyline)");

    const marketNm = normalizeLower(preferred.marketName);
    const looksH2H = MARKET_NAME_ALIASES.includes(marketNm);
    const core = coreBySport || looksH2H;

    return {
      marketId: String(preferred.marketId),
      marketName: preferred.marketName,
      match,
      core,
    };
  };

  const fetchAndEmitOdds = async () => {
    try {
      const { marketId, marketName, match, core } = await ensurePreferredMarket();

      // Fetch odds from provider only (no trovetown)
      let primaryRaw = core
        ? await getJSON('/api/new/GetMarketOdds', { market_id: marketId }, 10000)
        : await getJSON('/api/v2/othersports',   { marketids: marketId }, 10000);

      let oddsBlock = normalizeOddsBlock(primaryRaw, marketId);

      if (!oddsBlock || !Array.isArray(oddsBlock.runners) || !oddsBlock.runners.length) {
        const secondaryRaw = !core
          ? await getJSON('/api/new/GetMarketOdds', { market_id: marketId }, 10000)
          : await getJSON('/api/v2/othersports',   { marketids: marketId }, 10000);
        oddsBlock = normalizeOddsBlock(secondaryRaw, marketId);
      }

      if (!oddsBlock || !Array.isArray(oddsBlock.runners) || !oddsBlock.runners.length) {
        return null; // nothing to emit
      }

      // Apply team names for other sports if needed
      if (!core && oddsBlock?.runners?.length) {
        oddsBlock.runners = assignTeamNamesToRunners(oddsBlock.runners, match.eventName);
      }

      // Build runner name map (stable names from DB if present)
      const runnerNameMap = {};
      (match.matchRunners || []).forEach((r) => {
        const idStr = String(r.selectionId || r.runnerId);
        if (idStr) runnerNameMap[idStr] = r.runnerName;
      });

      const enrichedSource = oddsBlock.runners.map((r) => ({
        ...r,
        selectionId: r.selectionId ?? r.id ?? r.selection_id ?? r.selectionID,
        runnerName:
          runnerNameMap[String(r.selectionId)] ||
          r.runnerName ||
          r.selectionName ||
          r.name ||
          `Runner ${r.selectionId}`,
        ex: r.ex || { availableToBack: r.availableToBack || [], availableToLay: r.availableToLay || [] },
      }));

      const matchRunnersUsed = (Array.isArray(match?.matchRunners) && match.matchRunners.length)
        ? match.matchRunners
        : enrichedSource.map((r, i) => ({
            selectionId: Number(r.selectionId),
            runnerId: String(r.selectionId),
            runnerName: r.runnerName || r.selectionName || r.name || `Runner ${i + 1}`,
          }));

      // Persist matchRunners if DB lacks them
      if ((!match?.matchRunners || !match.matchRunners.length) && matchRunnersUsed.length) {
        try {
          await Match.updateOne(
            { eventId },
            { $set: { matchRunners: matchRunnersUsed } }
          ).exec();
        } catch {}
      }

      // Opening balance + runner set for P&L calc
      let openingbalance = toNumberSafe(match.openingbalance, 0);
      let runnersForPNL = Array.isArray(match.adminBetfairOdds) ? match.adminBetfairOdds : [];

      if (userId) {
        try {
          const fresh = await Match.findOne({ eventId }).lean();
          const investmentEntry =
  (fresh?.userOpeningbalanceHistory || [])
    .filter((e) => String(e?.userId) === String(userId))
    .sort((a, b) => new Date(b?.date || 0) - new Date(a?.date || 0))[0] || null;

const userOpening = toNumberSafe(investmentEntry?.amount, NaN);
openingbalance = Number.isFinite(userOpening) && userOpening > 0
  ? userOpening
  : (userId ? 0 : toNumberSafe(fresh?.openingbalance ?? match.openingbalance, 0));

          const own = (fresh?.userOwnOdds || []).find((u) => String(u.userId) === String(userId));
          if (own && Array.isArray(own.runners) && own.runners.length) {
            runnersForPNL = own.runners;
          }
        } catch {}
      }

      const selectionIdsOrder = matchRunnersUsed.map(r => parseInt(r.runnerId ? r.runnerId : r.selectionId));

      const runnerData = await Promise.all(
        enrichedSource.map(async (runner) => {
          const backs = runner.ex?.availableToBack || runner.availableToBack || [];
          const lays  = runner.ex?.availableToLay  || runner.availableToLay  || [];

          const bestBack = backs?.[0];
          const bestLay  = lays?.[0];

          const bestBackPrice = toNumberSafe(bestBack?.price, 0);
          const bestLayPrice  = toNumberSafe(bestLay?.price, 0);

          let backAmount = 0, layAmount = 0;
          if (openingbalance > 0) {
            if (bestBackPrice > 0) backAmount = await getAmount({ side: "Back", odd: bestBackPrice, investmentLimit: openingbalance });
            if (bestLayPrice  > 0) layAmount  = await getAmount({ side: "Lay",  odd: bestLayPrice,  investmentLimit: openingbalance });
          }

          // What-if net for top back/lay (include tip)
          let backNetMap = null, layNetMap = null, backNetRaw = null, layNetRaw = null;
          if (bestBackPrice > 0 && backAmount > 0) {
            const netArr = await getNetProfit({
              runners: runnersForPNL,
              matchRunners: matchRunnersUsed,
              tip: {
                selection_id: toNumberSafe(runner.selectionId, 0),
                side: "Back",
                odd: toNumberSafe(bestBackPrice, 0),
                amount: toNumberSafe(backAmount, 0),
              },
              amount: openingbalance,
            });
            backNetRaw = netArr;
            backNetMap = buildNetMap(netArr, selectionIdsOrder);
          }
          if (bestLayPrice > 0 && layAmount > 0) {
            const netArr = await getNetProfit({
              runners: runnersForPNL,
              matchRunners: matchRunnersUsed,
              tip: {
                selection_id: toNumberSafe(runner.selectionId, 0),
                side: "Lay",
                odd: toNumberSafe(bestLayPrice, 0),
                amount: toNumberSafe(layAmount, 0),
              },
              amount: openingbalance,
            });
            layNetRaw = netArr;
            layNetMap = buildNetMap(netArr, selectionIdsOrder);
          }

          const profitIfBackWins = backNetMap ? Number(backNetMap[Number(runner.selectionId)] ?? 0) : 0;
          const lossIfBackLoses  = backNetMap
            ? Math.min(...Object.entries(backNetMap)
                .filter(([sid]) => Number(sid) !== Number(runner.selectionId))
                .map(([,v]) => Number(v)), 0)
            : 0;

          const profitIfLayWins = layNetMap ? Number(layNetMap[Number(runner.selectionId)] ?? 0) : 0;
          const lossIfLayLoses  = layNetMap
            ? Math.min(...Object.entries(layNetMap)
                .filter(([sid]) => Number(sid) !== Number(runner.selectionId))
                .map(([,v]) => Number(v)), 0)
            : 0;

          const oddsObj = { back: bestBackPrice, lay: bestLayPrice };
          const AmmountObj = { back: toNumberSafe(backAmount, 0), lay: toNumberSafe(layAmount, 0) };
          const ProfitObj  = { back: profitIfBackWins, lay: profitIfLayWins };
          const LossObj    = { back: lossIfBackLoses,  lay: lossIfLayLoses  };

          return {
            selectionId: runner.selectionId,
            runnerName: runner.runnerName,
            lastPriceTraded: runner.lastPriceTraded || 0,

            odds: oddsObj,
            Ammount: AmmountObj,
            Profit: ProfitObj,
            Loss: LossObj,

            // Keep both the simple 'net' (raw) and the computed Profit/Loss for compatibility
            availableToBack: (backs || []).map((b, idx) => ({
              price: b.price,
              size: b.size,
              amount: idx === 0 ? AmmountObj.back : 0,
              net:    idx === 0 ? backNetRaw : null,      // raw array (your new API style)
              netProfit: idx === 0 ? profitIfBackWins : null, // legacy fields
              netLoss:   idx === 0 ? lossIfBackLoses  : null,
            })),
            availableToLay: (lays || []).map((l, idx) => ({
              price: l.price,
              size: l.size,
              amount: idx === 0 ? AmmountObj.lay : 0,
              net:    idx === 0 ? layNetRaw : null,
              netProfit: idx === 0 ? profitIfLayWins : null,
              netLoss:   idx === 0 ? lossIfLayLoses  : null,
            })),
            oddsHistory: [
              {
                availableToBack: (backs || []).map(({ price, size }) => ({ price, size })),
                availableToLay: (lays || []).map(({ price, size }) => ({ price, size })),
                timestamp: new Date(),
              },
            ],
          };
        })
      );

      // Persist current snapshot and emit
      try {
        await Match.updateOne(
          { eventId },
          { $set: {
              betfairOdds: runnerData.map(r => ({
                selectionId: r.selectionId,
                runnerName: r.runnerName,
                lastPriceTraded: r.lastPriceTraded || 0,
                availableToBack: (r.availableToBack || []).map(b => ({ price: b.price, size: b.size })),
                availableToLay:  (r.availableToLay  || []).map(l => ({ price: l.price, size: l.size })),
                odds: r.odds,
                Ammount: r.Ammount,
                Profit: r.Profit,
                Loss: r.Loss,
                oddsHistory: Array.isArray(r.oddsHistory) ? r.oddsHistory.slice(-1) : []
              })),
              eventName: cleanEventName(match.eventName)
            } }
        ).exec();
      } catch (e) {
        console.error('❌ Failed to persist betfairOdds in getBetfairOddsForRunner:', e.message);
      }

      setMatchInTempStore(eventId, { ...match, betfairOdds: runnerData });

      io?.emit("betfair_odds_update", {
        eventId,
        userId,
        odds: { marketId, marketName, matchName: match.eventName, runners: runnerData },
      });

      return { marketId, marketName, runners: runnerData };
    } catch (e) {
      console.error("⚠️ fetchAndEmitOdds error:", e?.message || e);
      return null;
    }
  };

  intervalTimers[eventId] = intervalTimers[eventId] || {};
  intervalTimers[eventId].oddsInterval = setInterval(fetchAndEmitOdds, 500);

  const initialMarketData = await fetchAndEmitOdds();

  const safeMarketData =
    initialMarketData || { marketId: null, marketName: null, runners: [] };

  res.status(200).json({
    success: true,
    message: `Started 0.5s live Betfair odds streaming for eventId: ${eventId}`,
    marketId: safeMarketData.marketId,
    marketName: safeMarketData.marketName,
    marketData: safeMarketData,
    runners: safeMarketData.runners,
    odds: safeMarketData,
  });
});

/* -------------------------------------------------------------------------- */
/*                          DB: load one match snapshot                        */
/* -------------------------------------------------------------------------- */

const getMatchById = catchAsyncErrors(async (req, res) => {
  const { eventId } = req.params;
  const { userId } = req.query;

  const match = await Match.findOne({ eventId });
  if (!match) {
    return res.status(404).json({ success: false, message: 'Match not found in database.' });
  }

  const computedStatus = computeStatusSmart({
    openDate: match.openDate,
    sportId: match.sportId,
    markets: match.markets,
    oddsData: null
  });
  const finalStatus = match.status || computedStatus;

  const investmentEntry = match?.userOpeningbalanceHistory
    ?.filter(e => e?.userId?.toString() === userId)
    ?.sort((a, b) => new Date(b?.date) - new Date(a?.date))[0] ?? null;

  const adminOB = toNumberSafe(match?.openingbalance, 0);
  const userOBMaybe = toNumberSafe(investmentEntry?.amount, NaN);
  const amount = userId
    ? (Number.isFinite(userOBMaybe) && userOBMaybe > 0 ? userOBMaybe : adminOB)
    : adminOB;

  const runners = userId
    ? match?.userOwnOdds?.find(u => String(u.userId) === String(userId))?.runners
    : match?.adminBetfairOdds;

  const matchRunnersUsed =
    (Array.isArray(match?.matchRunners) && match.matchRunners.length)
      ? match.matchRunners
      : (Array.isArray(match?.betfairOdds) ? match.betfairOdds : []).map((r, i) => ({
          selectionId: Number(r.selectionId),
          runnerId: String(r.selectionId),
          runnerName: r.runnerName || `Runner ${i+1}`,
        }));

  const data = await getNetProfit({ runners, matchRunners: matchRunnersUsed, amount });

  let markets = Array.isArray(match.markets) ? match.markets : [];
  let preferredMarket =
    markets.find(m => String(m.marketName || '').toLowerCase() === 'match odds') ||
    markets.find(m => String(m.marketName || '').toLowerCase() === 'moneyline') ||
    markets.find(m => String(m.marketName || '').toLowerCase() === 'regular time match odds') ||
    markets[0];

  let marketId = preferredMarket?.marketId || null;

  if (!marketId) {
    const arr = await fetchMarketsList({ eventId, sportId: match.sportId, timeout: 10000 });
    if (arr.length) {
      preferredMarket =
        arr.find(x => MARKET_NAME_ALIASES.includes(String(x.marketName || '').toLowerCase())) || arr[0];
      marketId = preferredMarket?.marketId ? String(preferredMarket.marketId) : null;
      markets = arr.map(x => ({ marketId: String(x.marketId), marketName: x.marketName }));
      try {
        await Match.updateOne({ eventId }, { $set: { markets } }).exec();
      } catch {}
    }
  }

  let betfairRunners = Array.isArray(match.betfairOdds) ? match.betfairOdds : [];
  if ((!betfairRunners.length) && marketId) {
    try {
      const isCore = await isCoreSport(match.sportId, match.sportName);
      let raw;
      if (isCore) {
        raw = await getJSON('/api/new/GetMarketOdds', { market_id: marketId }, 10000);
      } else {
        raw = await getJSON('/api/v2/othersports', { marketids: marketId }, 10000);
      }
      const oddsBlock = normalizeOddsBlock(raw, marketId);

      if (!isCore && oddsBlock?.runners?.length) {
        oddsBlock.runners = assignTeamNamesToRunners(oddsBlock.runners, match.eventName);
      }

      if (oddsBlock?.runners?.length) {
        const adminMap = new Map((match.adminBetfairOdds || []).map(a => [String(a.selectionId), a]));
        const runnersEnriched = oddsBlock.runners.map(r => {
          const sel = r.selectionId;
          const books = extractBooksFromRunner(r);
          let atb = books.availableToBack;
          let atl = books.availableToLay;
          if (!atb.length && !atl.length) {
            const base = adminMap.get(String(sel));
            if (base?.odds) {
              if (Number(base.odds.back) > 0) atb = [{ price: Number(base.odds.back), size: 0 }];
              if (Number(base.odds.lay)  > 0) atl = [{ price: Number(base.odds.lay),  size: 0 }];
            }
          }

          const bestBackPrice = Number(atb?.[0]?.price || 0);
          const bestLayPrice  = Number(atl?.[0]?.price || 0);

          return {
            selectionId: sel,
            runnerName: r.runnerName || r.selectionName || r.name || `Runner ${sel}`,
            lastPriceTraded: Number(r.lastPriceTraded ?? r.lastTradedPrice ?? r.ltp ?? 0) || 0,

            odds: { back: bestBackPrice, lay: bestLayPrice },
            Ammount: { back: 0, lay: 0 },
            Profit: { back: 0, lay: 0 },
            Loss:   { back: 0, lay: 0 },

            availableToBack: atb,
            availableToLay:  atl,
            oddsHistory: [{
              availableToBack: atb,
              availableToLay:  atl,
              timestamp: new Date()
            }]
          };
        });

        betfairRunners = runnersEnriched;

        try {
          await Match.updateOne(
            { eventId: match.eventId },
            { $set: { betfairOdds: betfairRunners.map(r => ({
              selectionId: r.selectionId,
              runnerName: r.runnerName,
              lastPriceTraded: r.lastPriceTraded || 0,
              availableToBack: (r.availableToBack || []).map(b => ({ price: b.price, size: b.size })),
              availableToLay:  (r.availableToLay  || []).map(l => ({ price: l.price, size: l.size })),
              oddsHistory: Array.isArray(r.oddsHistory) ? r.oddsHistory.slice(-1) : []
            })), eventName: cleanEventName(match.eventName) } }
          ).exec();
        } catch (e) {
          console.error('❌ Failed to persist fetched betfairOdds in getMatchById:', e.message);
        }
      }
    } catch (e) {
      console.error('getMatchById live-odds fetch error:', e?.message || e);
    }
  }

  const processedMatch = {
    eventId: match.eventId,
    eventName: cleanEventName(match.eventName),
    competitionName: match.competitionName,
    competitionId: match.competitionId || match.tournamentId,
    sportId: match.sportId,
    sportName: match.sportName,
    marketId: marketId || null,
    openDate: match.openDate,
    status: finalStatus,
    matchRunners: (match.matchRunners || []).map(r => ({
      selectionId: r.selectionId || r.runnerId,
      runnerName: r.runnerName,
      sortPriority: null
    })),
    markets: markets,
    adminBetfairOdds: match.adminBetfairOdds,
    userOwnOdds: match?.userOwnOdds?.find(u => String(u.userId) === String(userId)),
    betfairOdds: betfairRunners,
    scoreData: match.scoreData,
    netProfit: data ?? [],
    openingbalance: userId ? 0 : toNumberSafe(match?.openingbalance, 0),
  };

  setMatchInTempStore(eventId, processedMatch);

  return res.status(200).json({
    success: true,
    message: 'Match fetched from database and stored in memory.',
    data: processedMatch
  });
});

/* -------------------------------------------------------------------------- */
/*                         Admin/User odds & investments                       */
/* -------------------------------------------------------------------------- */

function sanitizeOdds(oddsArr = []) {
  return (oddsArr || []).map((odds) => {
    const plain = (odds && typeof odds.toObject === 'function') ? odds.toObject() : odds || {};
    const { expiresAt, __v, __parentArray, $__parent, $__ , ...rest } = plain;

    let cleanHistory = [];
    if (Array.isArray(rest.history)) {
      cleanHistory = rest.history.map((h) => {
        const hPlain = (h && typeof h.toObject === 'function') ? h.toObject() : h || {};
        const { expiresAt: _x, __v: _v, __parentArray: _pa, $__parent: _pp, $__: _pd, ...hRest } = hPlain;
        return hRest;
      });
    }
    return { ...rest, history: cleanHistory };
  });
}

const addAdminBetfairOdds = catchAsyncErrors(async (req, res) => {
  const io = req.app.get("io");
  const { eventId, selectionId } = req.params;
  const { odds, Ammount, Profit } = req.body;

  const match = await Match.findOne({ eventId });
  if (!match) return res.status(404).json({ message: "Match not found" });

  const adminOpeningBalance = toNumberSafe(match.openingbalance, 0);

  const matchRunner = (match.matchRunners || []).find(r =>
    String(r.runnerId) === String(selectionId) || String(r.selectionId) === String(selectionId)
  );
  let runnerName = matchRunner ? matchRunner.runnerName : null;
  if (!runnerName) {
    const teams = parseTeamNamesFromEvent(match.eventName);
    if (teams.length === 2) {
      runnerName = Number(selectionId) % 2 === 0 ? teams[1] : teams[0];
    } else {
      runnerName = "Unknown Runner";
    }
  }

  let existing = (match.adminBetfairOdds || []).find(o => Number(o.selectionId) === Number(selectionId));
  const layingEntry = { odds, Ammount, Profit, Loss: { back: 0, lay: 0 }, timestamp: new Date() };

  if (!existing) {
    match.adminBetfairOdds = match.adminBetfairOdds || [];
    match.adminBetfairOdds.push({
      selectionId: Number(selectionId),
      runnerName,
      odds, Ammount, Profit,
      Loss: { back: 0, lay: 0 },
      createdAt: new Date(),
      layingHistory: [layingEntry],
    });
  } else {
    existing.odds = odds;
    existing.Ammount = Ammount;
    existing.Profit = Profit;
    existing.Loss = existing.Loss || { back: 0, lay: 0 };
    existing.createdAt = new Date();
    existing.layingHistory = existing.layingHistory || [];
    existing.layingHistory.push(layingEntry);
    if (!existing.runnerName || isGenericRunnerName(existing.runnerName)) {
      existing.runnerName = runnerName;
    }
  }

  match.userBetfairOdds = [];

  for (const userEntry of (match.userOpeningbalanceHistory || [])) {
    const uid = userEntry.userId.toString();
    const userOpeningBalance = toNumberSafe(userEntry.amount, 0);

    const updatedUserOdds = (match.adminBetfairOdds || []).map((adminOdds) => {
      const calc = calculateUserOdds(
        {
          selectionId: adminOdds.selectionId,
          runnerName: adminOdds.runnerName,
          odds: adminOdds.odds,
          Ammount: adminOdds.Ammount,
          Profit: adminOdds.Profit,
        },
        adminOpeningBalance,
        userOpeningBalance,
        uid
      );
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 60 * 1000);

      const historyEntry = {
        odds: { ...calc.odds },
        Ammount: { ...calc.Ammount },
        Profit: { ...calc.Profit },
        Loss:   { back: 0, lay: 0 },
        timestamp: now,
        expiresAt,
      };

      return {
        ...calc,
        userId: uid,
        runnerName: adminOdds.runnerName,
        selectionId: adminOdds.selectionId,
        referenceAdminOpeningBalance: adminOpeningBalance,
        userOpeningBalance,
        createdAt: now,
        timestamp: now,
        expiresAt,
        history: [historyEntry],
      };
    });

    match.userBetfairOdds.push(...updatedUserOdds);

    io?.to(uid).emit("userOddsUpdated", {
      success: true,
      eventId,
      userId: uid,
      oddsHistory: sanitizeOdds(updatedUserOdds),
    });
  }

  await match.save();

  const sideName = odds?.back != null ? 'Back' : 'Lay';
  const oddVal = odds?.back ?? odds?.lay ?? null;
  const amtVal = Ammount?.back ?? Ammount?.lay ?? null;

  io?.emit("admin_tip_update", {
    eventId,
    adminBetfairOdds: match.adminBetfairOdds,
    layingEntry: {
      runnerName,
      side: sideName,
      odd: oddVal,
      amount: amtVal,
      timestamp: new Date(),
    },
  });

  res.status(200).json({
    success: true,
    message: "Admin odds added/updated and user odds generated successfully.",
    updatedSelectionId: selectionId,
  });
});

/* -------------------------------------------------------------------------- */
/*   ✅ User: add tip AND compute Profit/Loss for that tip using remote API    */
/*   (Race-condition safe atomic $push + arrayFilters)                         */
/* -------------------------------------------------------------------------- */
const addUserBetfairOdds = catchAsyncErrors(async (req, res) => {
  const { userId, eventId, selectionId } = req.params;
  const { odds, Ammount, clientTipId: rawClientTipId } = req.body;

  // basic validation
  if (!userId || !eventId || !selectionId) {
    return res.status(400).json({ success: false, message: "userId, eventId and selectionId are required in the URL." });
  }
  if (!odds || !Ammount) {
    return res.status(400).json({ success: false, message: "Body must include 'odds' and 'Ammount' objects." });
  }

  const hasBack = odds.back != null && Number.isFinite(toNumberSafe(odds.back, NaN));
  const hasLay  = odds.lay  != null && Number.isFinite(toNumberSafe(odds.lay, NaN));
  if (!hasBack && !hasLay) {
    return res.status(400).json({ success: false, message: "Provide exactly one side: set either odds.back or odds.lay." });
  }
  if (hasBack && hasLay) {
    return res.status(400).json({ success: false, message: "Only one side allowed per request (either back OR lay)." });
  }

  const sideKey = hasBack ? "back" : "lay";
  const oddVal  = toNumberSafe(odds[sideKey], NaN);
  const amtVal  = toNumberSafe(Ammount[sideKey], NaN);
  if (!Number.isFinite(oddVal) || !Number.isFinite(amtVal) || amtVal <= 0) {
    return res.status(400).json({ success: false, message: "Invalid odd/amount value." });
  }

  const match = await Match.findOne({ eventId });
  if (!match) return res.status(404).json({ success: false, message: "Match not found" });

  const selIdNum = Number(selectionId);

  // derive runnerName
  const matchRunner = (match.matchRunners || []).find(r =>
    String(r.runnerId ?? r.selectionId) === String(selectionId)
  );
  let runnerName = matchRunner?.runnerName || null;
  if (!runnerName) {
    const teams = parseTeamNamesFromEvent(match.eventName);
    if (teams.length === 2) {
      runnerName = selIdNum % 2 === 0 ? teams[1] : teams[0];
    } else {
      runnerName = "Unknown Runner";
    }
  }

  const now = new Date();
  const clientTipId = (typeof rawClientTipId === "string" ? rawClientTipId.trim() : "") || null;

  const layingEntry = {
    odds:    { back: hasBack ? oddVal : null, lay: hasLay ? oddVal : null },
    Ammount: { back: hasBack ? amtVal : null, lay: hasLay ? amtVal : null },
    Profit:  { back: 0, lay: 0 },
    Loss:    { back: 0, lay: 0 },
    timestamp: now,
    ...(clientTipId ? { clientTipId } : {}),
  };

  /* ---------------------------------------------------------------------- */
  /*  ✅ Atomic, race-safe insert + robust de-dup                           */
  /* ---------------------------------------------------------------------- */

  // 1) Ensure user block exists (NO duplicates)
  await Match.updateOne(
    {
      eventId,
      userOwnOdds: { $not: { $elemMatch: { userId: String(userId) } } },
    },
    {
      $push: { userOwnOdds: { userId: String(userId), runners: [] } },
    }
  );

  // 2) Ensure runner block exists for this user (NO duplicates)
  const hasRunner = await Match.exists({
    eventId,
    userOwnOdds: {
      $elemMatch: {
        userId: String(userId),
        "runners.selectionId": selIdNum,
      },
    },
  });

  if (!hasRunner) {
    await Match.updateOne(
      { eventId, "userOwnOdds.userId": String(userId) },
      {
        $push: {
          "userOwnOdds.$.runners": {
            selectionId: selIdNum,
            runnerName,
            layingHistory: [],
          },
        },
      }
    );
  }

  // 2.5) Strong de-dup: if clientTipId is provided and already exists, skip
  if (clientTipId) {
    const already = await Match.exists({
      eventId,
      userOwnOdds: {
        $elemMatch: {
          userId: String(userId),
          runners: {
            $elemMatch: {
              selectionId: selIdNum,
              "layingHistory.clientTipId": clientTipId,
            },
          },
        },
      },
    });
    if (already) {
      const fresh = await Match.findOne({ eventId }).lean();
      const userOwnOddsForUser =
        (fresh?.userOwnOdds || []).find(o => String(o.userId) === String(userId))
        || { userId: String(userId), runners: [] };

      return res.status(200).json({
        success: true,
        message: "Duplicate tip ignored (same clientTipId).",
        updatedSelectionId: String(selectionId),
        userOwnOdds: userOwnOddsForUser,
        deduped: true,
      });
    }
  } else {
    // 2.6) Fallback soft de-dup: same side/rate/amount within 3s
    const fresh = await Match.findOne({ eventId }).lean();
    const myUser = (fresh?.userOwnOdds || []).find(o => String(o.userId) === String(userId));
    const myRunner = (myUser?.runners || []).find(r => Number(r.selectionId) === selIdNum);
    const last = (myRunner?.layingHistory || []).slice(-1)[0];

    if (last) {
      const lastSide = last?.odds?.lay ? "Lay" : "Back";
      const lastRate = Number(last?.odds?.lay ?? last?.odds?.back ?? 0);
      const lastAmt  = Number(last?.Ammount?.lay ?? last?.Ammount?.back ?? 0);
      const lastTs   = last?.timestamp ? new Date(last.timestamp).getTime() : 0;
      const diffMs   = Math.abs(Date.now() - lastTs);

      const sameTip = (lastSide === (hasLay ? "Lay" : "Back")) &&
                      (lastRate === oddVal) &&
                      (lastAmt  === amtVal) &&
                      diffMs <= 3000;

      if (sameTip) {
        return res.status(200).json({
          success: true,
          message: "Duplicate tip ignored (same side/rate/amount within 3s). Consider sending clientTipId for stronger guarantees.",
          updatedSelectionId: String(selectionId),
          userOwnOdds: myUser || { userId: String(userId), runners: [] },
          deduped: true,
        });
      }
    }
  }

  // 3) Append the new laying entry once (targets the correct user + runner)
  await Match.updateOne(
    { eventId },
    {
      $push: {
        "userOwnOdds.$[u].runners.$[r].layingHistory": layingEntry,
      },
    },
    {
      arrayFilters: [
        { "u.userId": String(userId) },
        { "r.selectionId": selIdNum },
      ],
    }
  );

  // read back fresh and respond consistently
  const freshAfter = await Match.findOne({ eventId }).lean();
  const userOwnOddsForUser =
    (freshAfter?.userOwnOdds || []).find(o => String(o.userId) === String(userId))
    || { userId: String(userId), runners: [] };

  return res.status(200).json({
    success: true,
    message: "User odds added/updated successfully.",
    updatedSelectionId: String(selectionId),
    userOwnOdds: userOwnOddsForUser,
    deduped: false,
  });
});


/* -------------------------------------------------------------------------- */
/*            User: get odds + investment (coin-gated; admin bypass)           */
/* -------------------------------------------------------------------------- */

const getUserMatchOddsAndInvestment = catchAsyncErrors(async (req, res) => {
  const io = req.app.get("io");
  const { eventId } = req.params;
  const userId = req.user?._id?.toString();

  const user = await User.findById(userId);
  if (!user) {
    return res.status(401).json({ success: false, message: "Unauthorized: User not found." });
  }

  const now = new Date();
  const isAdminOrSuperuser = user.role === "admin" || user.role === "superuser";

  let hasValidAccess = false;
  if (isAdminOrSuperuser) {
    hasValidAccess = true;
  } else {
    const keys = Array.isArray(user.keys) ? user.keys : [];
    const hasDiamond = keys.some((k) =>
      (Array.isArray(k.coin) ? k.coin : []).some(
        (c) =>
          (c?.type === "diamond" || c?.coinType === "diamond") &&
          c?.usedAt &&
          c?.expiresAt &&
          new Date(c.expiresAt) > now
      )
    );
    const hasGoldForThisEvent = keys.some((k) =>
      (Array.isArray(k.coin) ? k.coin : []).some((c) => {
        const cEventId = c?.usedForEventId != null ? String(c.usedForEventId) : "";
        return (
          (c?.type === "gold" || !c?.type || c?.coinType === "gold") &&
          cEventId === String(eventId) &&
          c?.usedAt &&
          c?.expiresAt &&
          new Date(c.expiresAt) > now
        );
      })
    );
    hasValidAccess = hasDiamond || hasGoldForThisEvent;
  }

  if (!hasValidAccess) {
    return res.status(403).json({
      success: false,
      message: "Access denied: Please redeem a gold coin for this match, or a diamond coin for all matches.",
    });
  }

  const match = await Match.findOne({ eventId });
  if (!match) {
    return res.status(404).json({ success: false, message: "Match not found." });
  }

  const latestInvestment = (Array.isArray(match.userOpeningbalanceHistory) ? match.userOpeningbalanceHistory : [])
    .filter((entry) => {
      try { return String(entry?.userId) === String(userId); } catch { return false; }
    })
    .sort((a, b) => new Date(b?.date || 0) - new Date(a?.date || 0))[0] || null;

  const adminOpeningBalance = toNumberSafe(match.openingbalance, 0);
const userOpeningBalance = latestInvestment
  ? toNumberSafe(latestInvestment.amount, 0)
  : 0;


  const investmentTime =
    latestInvestment?.date
      ? new Date(latestInvestment.date)
      : ((match.createdAt && new Date(match.createdAt)) ||
         (match.openDate && new Date(match.openDate)) ||
          new Date(0));

  const allUserOddsForThisUser = (Array.isArray(match.userBetfairOdds) ? match.userBetfairOdds : [])
    .filter(o => String(o?.userId) === String(userId));

  const currentSessionOdds = allUserOddsForThisUser.filter((o) => {
    const created = o?.createdAt ? new Date(o.createdAt) : null;
    return created && !isNaN(created) && created >= investmentTime;
  });

  if (currentSessionOdds.length > 0) {
    const sanitizedOdds = sanitizeOdds(currentSessionOdds);
    const payload = {
      success: true,
      userId,
      eventId,
      openingbalance: userOpeningBalance,
      oddsHistory: sanitizedOdds,
    };
    try { io?.to(String(userId)).emit("userOddsUpdated", payload); } catch {}
    return res.status(200).json(payload);
  }

  let markets = Array.isArray(match.markets) ? match.markets : [];
  if (!markets.length) {
    const arr = await fetchMarketsList({ eventId, sportId: match.sportId, timeout: 10000 });
    if (arr.length) {
      markets = arr.map(x => ({ marketId: String(x.marketId), marketName: x.marketName }));
      try { await Match.updateOne({ eventId }, { $set: { markets } }).exec(); } catch {}
    }
  }

  const isCoreBySport = await isCoreSport(match.sportId, match.sportName);
  const preferredName = pickPreferredMarketName(isCoreBySport);
  const preferred =
    markets.find(m => String(m.marketName || '').toLowerCase() === preferredName) ||
    markets.find(m => MARKET_NAME_ALIASES.includes(String(m.marketName || '').toLowerCase())) ||
    markets[0];

  const marketId = preferred?.marketId ? String(preferred.marketId) : null;
  const marketNameLc = String(preferred?.marketName || '').toLowerCase();
  const looksH2H = MARKET_NAME_ALIASES.includes(marketNameLc);
  const useCore = isCoreBySport || looksH2H;

  if (!marketId) {
    return res.status(200).json({
      success: true,
      userId,
      eventId,
      openingbalance: userOpeningBalance,
      oddsHistory: [],
    });
  }

  let oddsBlock = null;
  try {
    const primary = useCore
      ? await getJSON('/api/new/GetMarketOdds', { market_id: marketId }, 10000)
      : await getJSON('/api/v2/othersports',   { marketids: marketId }, 10000);

    oddsBlock = normalizeOddsBlock(primary, marketId);

    if (!oddsBlock || !Array.isArray(oddsBlock.runners) || !oddsBlock.runners.length) {
      const secondary = !useCore
        ? await getJSON('/api/new/GetMarketOdds', { market_id: marketId }, 10000)
        : await getJSON('/api/v2/othersports',   { marketids: marketId }, 10000);
      oddsBlock = normalizeOddsBlock(secondary, marketId);
    }
  } catch (e) {
    oddsBlock = null;
  }

  if (!oddsBlock || !Array.isArray(oddsBlock.runners) || !oddsBlock.runners.length) {
    return res.status(200).json({
      success: true,
      userId,
      eventId,
      openingbalance: userOpeningBalance,
      oddsHistory: [],
    });
  }

  if (!useCore && oddsBlock?.runners?.length) {
    oddsBlock.runners = assignTeamNamesToRunners(oddsBlock.runners, match.eventName);
  }

  const adminMap = new Map((match.adminBetfairOdds || []).map(a => [String(a.selectionId), a]));
  const adminBaseline = (Array.isArray(match.adminBetfairOdds) && match.adminBetfairOdds.length)
    ? match.adminBetfairOdds
    : oddsBlock.runners.map(r => {
        const books = extractBooksFromRunner(r);
        let atb = books.availableToBack;
        let atl = books.availableToLay;
        if (!atb.length && !atl.length) {
          const base = adminMap.get(String(r.selectionId));
          if (base?.odds) {
            if (Number(base.odds.back) > 0) atb = [{ price: Number(base.odds.back), size: 0 }];
            if (Number(base.odds.lay)  > 0) atl = [{ price: Number(base.odds.lay),  size: 0 }];
          }
        }
        return {
          selectionId: Number(r.selectionId),
          runnerName: r.runnerName || r.selectionName || r.name || `Runner ${r.selectionId}`,
          odds: {
            back: Number(atb?.[0]?.price || 0),
            lay:  Number(atl?.[0]?.price || 0),
          },
          Ammount: { back: 0, lay: 0 },
          Profit:  { back: 0, lay: 0 },
          Loss:    { back: 0, lay: 0 },
          createdAt: new Date(),
          layingHistory: []
        };
      });

  if (!adminBaseline.length) {
    return res.status(200).json({
      success: true,
      userId,
      eventId,
      openingbalance: userOpeningBalance,
      oddsHistory: [],
    });
  }

  const computed = adminBaseline.map(a => {
    const calc = calculateUserOdds(a, toNumberSafe(match.openingbalance, 0), userOpeningBalance, userId);
    return {
      ...calc,
      userId,
      runnerName: a.runnerName,
      selectionId: a.selectionId,
      referenceAdminOpeningBalance: toNumberSafe(match.openingbalance, 0),
      userOpeningBalance,
      createdAt: new Date(),
      history: [],
    };
  });

  match.userBetfairOdds = (match.userBetfairOdds || []).filter(o => String(o.userId) !== String(userId));
  match.userBetfairOdds.push(...computed);
  await match.save();

  const sanitized = sanitizeOdds(computed);
  const payload = {
    success: true,
    userId,
    eventId,
    openingbalance: userOpeningBalance,
    oddsHistory: sanitized,
  };

  try { io?.to(String(userId)).emit("userOddsUpdated", payload); } catch {}

  return res.status(200).json(payload);
});

/* -------------------------------------------------------------------------- */
/*                     Investment helpers (baseline builder)                   */
/* -------------------------------------------------------------------------- */

function buildAdminBaselineFromLive(betfairOdds = []) {
  return (betfairOdds || []).map(r => ({
    selectionId: Number(r.selectionId),
    runnerName: r.runnerName || `Runner ${r.selectionId}`,
    odds: {
      back:  Number(
        (r.availableToBack?.[0]?.price) ??
        (r.ex?.availableToBack?.[0]?.price) ?? 0
      ),
      lay:   Number(
        (r.availableToLay?.[0]?.price) ??
        (r.ex?.availableToLay?.[0]?.price) ?? 0
      ),
    },
    Ammount: { back: 0, lay: 0 },
    Profit:  { back: 0, lay: 0 },
    Loss:    { back: 0, lay: 0 },
    createdAt: new Date(),
    layingHistory: []
  }));
}

const userAddInvestment = catchAsyncErrors(async (req, res) => {
  const { eventId } = req.params;
  const userId = req.user?._id?.toString();

  const rawAmount = req.body?.amount;
  const amount = toNumberSafe(rawAmount, NaN);
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ success: false, message: "A valid amount is required." });
  }

  const match = await Match.findOne({ eventId });
  if (!match) return res.status(404).json({ success: false, message: "Match not found." });

  const existing = (Array.isArray(match.userBetfairOdds) ? match.userBetfairOdds : []).filter(o => String(o.userId) === String(userId));
  existing.forEach(o => {
    o.history = o.history || [];
    o.history.push({
      odds: { ...o.odds },
      Ammount: { ...o.Ammount },
      Profit: { ...o.Profit },
      Loss:   { ...o.Loss },
      timestamp: new Date(),
    });
  });

  match.userBetfairOdds = (match.userBetfairOdds || []).filter(o => String(o.userId) !== String(userId));
  match.userOpeningbalanceHistory = (match.userOpeningbalanceHistory || []).filter(e => String(e.userId) !== String(userId));

  match.userOpeningbalanceHistory.push({ userId, amount, date: new Date() });

  const adminOpeningBalance = toNumberSafe(match.openingbalance, 0);

  const adminBaseline = (Array.isArray(match.adminBetfairOdds) && match.adminBetfairOdds.length)
    ? match.adminBetfairOdds
    : buildAdminBaselineFromLive(match.betfairOdds);

  if (!adminBaseline.length) {
    await match.save();
    return res.status(200).json({
      success: true,
      message: "User investment stored, but no admin or live odds available to compute user odds yet.",
      userId, eventId,
      openingbalance: amount,
      userOdds: []
    });
  }

  const updated = adminBaseline.map(a => {
    const calc = calculateUserOdds(a, adminOpeningBalance, amount, userId);
    const existingHistory = existing.find(o => o.selectionId === a.selectionId)?.history || [];
    return {
      ...calc,
      userId,
      runnerName: a.runnerName,
      selectionId: a.selectionId,
      referenceAdminOpeningBalance: adminOpeningBalance,
      userOpeningBalance: amount,
      createdAt: new Date(),
      history: existingHistory,
    };
  });

  match.userBetfairOdds.push(...updated);
  await match.save();

  res.status(200).json({
    success: true,
    message: "User investment added and odds recalculated.",
    userId, eventId,
    openingbalance: amount,
    userOdds: updated,
  });
});

const adminAddInvestment = catchAsyncErrors(async (req, res) => {
  const { eventId } = req.params;

  const rawAmount = req.body?.amount;
  const amount = toNumberSafe(rawAmount, NaN);
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ success: false, message: "A valid amount is required." });
  }

  const match = await Match.findOne({ eventId });
  if (!match) return res.status(404).json({ success: false, message: "Match not found." });

  match.openingbalance = amount;
  await match.save();

  res.status(200).json({
    success: true,
    message: "Admin investment added.",
    eventId,
    openingbalance: amount,
  });
});

/* -------------------------------------------------------------------------- */
/*                            Misc sample endpoints                            */
/* -------------------------------------------------------------------------- */

const getSomething = catchAsyncErrors(async (req, res) => {
  const io = req.app.get("io");
  io?.emit("event_name", { message: "Socket is working!" });
  res.status(200).json({ success: true });
});

const manageUserInvestment = catchAsyncErrors(async (req, res, next) => {
  const rawAmount = req.body?.amount;
  const amount = toNumberSafe(rawAmount, 0);

  const user = await User.findById(req.user.id);
  if (!user) return next(new ErrorHandler("User not found", 404));

  const current = toNumberSafe(user.investment, 0);
  user.investment = current + amount;
  await user.save();

  res.status(200).json({
    success: true,
    message: "Investment updated successfully.",
    data: user
  });
});

/* -------------------------------------------------------------------------- */
/*      Live matches summary across all sports (fills missing sport name)      */
/* -------------------------------------------------------------------------- */

const listAllLiveMatches = catchAsyncErrors(async (req, res) => {
  const {
    tz = 'UTC',
    sportId,
    competitionId,
    selected,
    page = 1,
    limit = 500,
  } = req.query;

  const q = {};
  if (sportId) q.sportId = { $in: String(sportId).split(',').map(s => s.trim()).filter(Boolean) };
  if (competitionId) q.competitionId = { $in: String(competitionId).split(',').map(s => s.trim()).filter(Boolean) };

  if (typeof selected !== 'undefined') {
    const sel = String(selected).toLowerCase();
    if (sel === 'true') {
      q.$or = [{ selected: true }, { selected: { $exists: false } }];
    } else if (sel === 'false') {
      q.selected = false;
    }
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const pageSize = Math.min(1000, Math.max(1, parseInt(limit, 10) || 500));

  let rows = await Match.find(q)
    .sort({ openDate: 1 })
    .skip((pageNum - 1) * pageSize)
    .limit(pageSize)
    .lean();

  const isLiveLike = (rawStatus) => /^(in\s*progress|live)$/i.test(String(rawStatus || ''));
  rows = rows.filter(m => {
    const smart = computeStatusSmart({
      openDate: m.openDate,
      sportId: m.sportId,
      markets: m.markets,
      oddsData: null,
    });
    return isLiveLike(smart) || isLiveLike(m.status);
  });

  if (!rows.length) {
    return res.status(200).json({ ok: true, tz, page: pageNum, count: 0, rows: [] });
  }

  const SPORT_FALLBACK_BY_ID = {
    '1': 'Soccer',
    '2': 'Tennis',
    '3': 'Golf',
    '4': 'Cricket',
    '5': 'Rugby Union',
    '1477': 'Rugby League',
    '6': 'Boxing',
    '7': 'Horse Racing',
    '8': 'Motor Sport',
    '10': 'Special Bets',
    '998917': 'Volleyball',
    '11': 'Cycling',
    '2152880': 'Gaelic Games',
    '6422': 'Snooker',
    '6423': 'American Football',
    '7511': 'Baseball',
    '451485': 'Winter Sports',
    '7522': 'Basketball',
    '7524': 'Ice Hockey',
    '61420': 'Australian Rules',
    '468328': 'Handball',
    '3503': 'Darts',
    '26420387': 'Mixed Martial Arts',
    '4339': 'Greyhound Racing',
    '2378961': 'Politics',
  };

  const guessSportFromCompetition = (name = '') => {
    const s = String(name).toLowerCase();
    if (/\bafl\b/.test(s) || /\bwomen'?s?\s*afl\b/.test(s) || /\bvfl\b/.test(s)) return 'Australian Rules';
    if (/\bnrlw?\b/.test(s) || /rugby\s*league/.test(s)) return 'Rugby League';
    if (/\bnpc\b/.test(s) || /rugby\s*union/.test(s) || /super\s*rugby/.test(s) ||
        /\burc\b/.test(s) || /top\s*14/.test(s) || /premiership\s*rugby/.test(s)) return 'Rugby Union';
    if (/ipl|psl|bbl|cricket|odi|t20/.test(s)) return 'Cricket';
    if (/la\s*liga|premier\s*league|serie\s*a|bundesliga|mls|uefa|champions|soccer\b|\bfootball\b/.test(s)) return 'Soccer';
    if (/nba|euroleague|basketball/.test(s)) return 'Basketball';
    if (/nhl|ice\s*hockey/.test(s)) return 'Ice Hockey';
    if (/mlb|npb|baseball/.test(s)) return 'Baseball';
    if (/atp|wta|tennis|challenger/.test(s)) return 'Tennis';
    if (/ufc|bellator|mma|mixed\s*martial\s*arts/.test(s)) return 'Mixed Martial Arts';
    if (/snooker|cue\s*sports/.test(s)) return 'Snooker';
    if (/volley/.test(s)) return 'Volleyball';
    return null;
  };

  const guessSportFromEvent = (name = '') => {
    const s = String(name).toLowerCase();
    if (/ipl|ashes|odi|t20|cricket/.test(s)) return 'Cricket';
    if (/vs|v\.?\s/.test(s) && /united|fc|city|real|cf|sc|ac\b/.test(s)) return 'Soccer';
    if (/grand\s*slam|open\s*|masters\s*\b|atp|wta|tennis/.test(s)) return 'Tennis';
    if (/nba|basketball/.test(s)) return 'Basketball';
    if (/nhl|hockey/.test(s)) return 'Ice Hockey';
    if (/mlb|baseball/.test(s)) return 'Baseball';
    return null;
  };

  const toDateTime = (d) => {
    const dt = new Date(d || Date.now());
    try {
      return {
        dateStr: dt.toLocaleDateString('en-CA', { timeZone: tz }),
        timeStr: dt.toLocaleTimeString('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false })
      };
    } catch {
        return { dateStr: dt.toISOString().slice(0, 10), timeStr: dt.toISOString().slice(11, 16) };
    }
  };

  const safeParseTeams = (evName = '') => {
    try {
      if (typeof parseTeamNamesFromEvent === 'function') return parseTeamNamesFromEvent(evName);
    } catch {}
    const s = String(evName);
    const m = s.split(/\s+vs\.?\s+|\s+v\.?\s+/i);
    return m.length === 2 ? m.map(x => x.trim()).filter(Boolean) : [];
  };

  const safeCleanEvent = (evName = '') => {
    try {
      if (typeof cleanEventName === 'function') return cleanEventName(evName);
    } catch {}
    return String(evName).trim();
  };

  const sportIds = [...new Set(rows.map(r => String(r.sportId)).filter(Boolean))];
  const compIds  = [...new Set(rows.map(r => String(r.competitionId)).filter(Boolean))];

  const [sportDocs, compDocs] = await Promise.all([
    Sport.find({ sportId: { $in: sportIds } }).select({ sportId: 1, sportName: 1, _id: 0 }).lean(),
    Competition.find({ competitionId: { $in: compIds } }).select({ competitionId: 1, competitionName: 1, sportName: 1, _id: 0 }).lean(),
  ]);

  const sportNameById = {};
  sportDocs.forEach(s => { sportNameById[String(s.sportId)] = s.sportName; });

  const compNameById = {};
  const compSportNameById = {};
  compDocs.forEach(c => {
    compNameById[String(c.competitionId)] = c.competitionName;
    if (c.sportName) compSportNameById[String(c.competitionId)] = c.sportName;
  });

  const summaries = rows.map(m => {
    const parsed = safeParseTeams(m.eventName);
    let teamsLabel = safeCleanEvent(m.eventName);
    if (parsed.length === 2) {
      teamsLabel = `${parsed[0]} vs ${parsed[1]}`;
    } else if (Array.isArray(m.matchRunners) && m.matchRunners.length) {
      const ordered = m.matchRunners
        .map((r, i) => ({ name: r.runnerName, sp: r.sortPriority != null ? Number(r.sortPriority) : i }))
        .sort((a, b) => a.sp - b.sp)
        .map(x => x.name)
        .filter(Boolean);
      if (ordered.length >= 2) teamsLabel = `${ordered[0]} vs ${ordered[1]}`;
    }
    if (!teamsLabel || /^\s*-$/.test(teamsLabel)) teamsLabel = 'Match TBD';

    const { dateStr, timeStr } = toDateTime(m.openDate);

    const sportName =
      m.sportName ||
      sportNameById[String(m.sportId)] ||
      compSportNameById[String(m.competitionId)] ||
      SPORT_FALLBACK_BY_ID[String(m.sportId)] ||
      guessSportFromCompetition(m.competitionName || compNameById[String(m.competitionId)] || '') ||
      guessSportFromEvent(m.eventName || '') ||
      'TBD';

    const competitionName =
      m.competitionName ||
      compNameById[String(m.competitionId)] ||
      m.competition?.name ||
      m.competition?.competitionName ||
      'TBD';

    return {
      eventId: m.eventId,
      sportId: m.sportId,
      competitionId: m.competitionId,
      sport: sportName,
      competition: competitionName,
      teams: teamsLabel,
      date: dateStr,
      time: timeStr,
      status: 'Live',
    };
  });

  summaries.sort((a, b) => (a.date === b.date ? (a.time < b.time ? -1 : 1) : (a.date < b.date ? -1 : 1)));

  return res.status(200).json({
    ok: true,
    tz,
    page: pageNum,
    count: summaries.length,
    rows: summaries,
  });
});

module.exports = {
  listAllLiveMatches,
  providerListEventTypes,
  providerGetCompetitions,
  updateMatchSelectedStatus,
  updateMatchAdminStatus,
  getMatches,
  listMatches,
  getMatchById,
  getBetfairOddsForRunner,     // now uses ONLY /api/new/GetMarketOdds and /api/v2/othersports
  getUserMatchOddsAndInvestment,
  userAddInvestment,
  adminAddInvestment,
  addAdminBetfairOdds,
  addUserBetfairOdds,
  getSomething,
  manageUserInvestment,
  // clearMatchCache, setMatchInTempStore, getMatchFromTempStore
};
