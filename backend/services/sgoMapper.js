// backend/services/sgoMapper.js

// helper to coerce numbers safely
const toNum = (v) =>
  v === null || v === undefined || v === "" ? undefined : Number(v);

/**
 * Map raw SGO Event object → your Event model shape
 */
const mapEvent = (e) => {
  const odds = Object.values(e?.odds || {});
  return {
    eventID: e.eventID,
    sportID: e.sportID || e.leagueID?.split("_")?.[0], // fallback
    leagueID: e.leagueID,
    status: {
      started: Boolean(e?.status?.started),
      finalized: Boolean(e?.status?.finalized),
      startsAt: e?.status?.startsAt ? new Date(e.status.startsAt) : null,
    },
    teams: {
      home: {
        teamID: e?.teams?.home?.teamID,
        names: e?.teams?.home?.names,
      },
      away: {
        teamID: e?.teams?.away?.teamID,
        names: e?.teams?.away?.names,
      },
    },
    markets: odds.map((o) => ({
      oddID: o.oddID,
      side: o.side || null,
      openOdds: toNum(o.openOdds),
      liveOdds: toNum(o.liveOdds),
      closeOdds: toNum(o.closeOdds),
      closeOverUnder: toNum(o.closeOverUnder),
      score: toNum(o.score),
    })),
    // raw: e, // uncomment if you want to store raw (remember to enable 'select' in model)
  };
};

/**
 * Map raw SGO Team object → your Team model shape
 */
const mapTeam = (t) => ({
  sportID: t.sportID,
  leagueID: t.leagueID,
  teamID: t.teamID,
  names: t.names,
  colors: t.colors,
});

module.exports = { mapEvent, mapTeam };
