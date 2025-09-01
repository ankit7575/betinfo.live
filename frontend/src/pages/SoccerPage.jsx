
import AppLayout from "../layout";
import React, { useEffect, useState, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import 'bootstrap/dist/css/bootstrap.min.css';
import '../components/Home/TipTable.css';
import Footer from "../components/Footer";
import { getSoccerMatches }               from '../actions/matchaction';
import SelectedMatchTable                 from './sections/ViewSoccerMatchselect';

const SoccerPage = () => {
   const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, error, soccerMatches = [] } = useSelector(s => s.match || {});
  const { user } = useSelector(s => s.user || {});
  const [searchTerm, setSearchTerm] = useState('');

  // Fetch on mount
  useEffect(() => {
    dispatch(getSoccerMatches());
  }, [dispatch]);

  // Compute now / start of today & tomorrow
  const { now, startOfToday, startOfTomorrow } = useMemo(() => {
    const n = new Date();
    const sot = new Date(n); sot.setHours(0,0,0,0);
    const tom = new Date(sot.getTime() + 24*60*60*1000);
    return { now: n, startOfToday: sot, startOfTomorrow: tom };
  }, []);

  // Search helper
  const normalize = str =>
    (str||'').toString().toLowerCase().replace(/[\s-]+/g,'');
  const passesSearch = m => {
    if (!searchTerm) return true;
    const term = normalize(searchTerm);
    const teams = m.eventName ||
      (m.matchRunners||[]).map(r=>r.runnerName).join(' vs ');
    const comp = m.competitionName||'';
    return normalize(teams).includes(term) || normalize(comp).includes(term);
  };

  // Partition into Today & Tomorrow (no further filtering)
  const { todayMatches, tomorrowMatches } = useMemo(() => {
    const t = [], tm = [];
    soccerMatches.forEach(m => {
      const d = new Date(m.openDate);
      if (d >= startOfToday && d < startOfTomorrow) {
        t.push(m);
      } else if (d >= startOfTomorrow && d < startOfTomorrow.getTime()+24*60*60*1000) {
        tm.push(m);
      }
    });
    return { todayMatches: t, tomorrowMatches: tm };
  }, [soccerMatches, startOfToday, startOfTomorrow]);

  // Formatters & Play handler
  const fmtDate = iso => new Date(iso).toLocaleDateString();
  const fmtTime = iso => new Date(iso).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
  const handleViewTip = (eventId, markets=[]) => {
    const mo = markets.find(x=>x.marketName==='Match Odds');
    navigate(`/soccertip?eventId=${eventId}&marketId=${mo?.marketId||''}`);
  };

  // Render one table section
  const renderMatches = (list, label) => {
    const shown = list.filter(passesSearch);
    if (!shown.length) {
      return <div className="text-center text-muted">No {label.toLowerCase()} matches.</div>;
    }
    return (
      <div className="table-responsive mb-5">
        <h4 className="white">{label} Matches</h4>
        <table className="table table-bordered table-hover glow-border">
          <thead className="table-dark">
            <tr>
              <th>Teams</th>
              <th>Date</th>
              <th>Time</th>
              <th>Status</th>
              <th>Competition</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {shown.map(m => {
              const teams = m.eventName ||
                (m.matchRunners||[]).map(r=>r.runnerName).join(' vs ');
              const isLive = new Date(m.openDate) <= now;
              return (
                <tr key={m.eventId}>
                  <td>{teams}</td>
                  <td>{fmtDate(m.openDate)}</td>
                  <td>{fmtTime(m.openDate)}</td>
                  <td>
                    {isLive
                      ? <span className="badge bg-success">Live</span>
                      : <span className="badge bg-warning text-dark">Upcoming</span>}
                  </td>
                  <td>{m.competitionName||'N/A'}</td>
                  <td>
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={() => handleViewTip(m.eventId, m.markets)}
                    >
                      Play
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  if (loading) return <div className="text-center my-4">Loading soccer matches…</div>;
  if (error)   return <div className="text-danger text-center my-4">Error: {error}</div>;


  return (
    <>
     <AppLayout />
             <div className="container-fluid">
      {/* Search box */}
      <div className="mb-4 search-box-dark">
        <input
          className="form-control form-control-lg search-dark-input"
          placeholder="🔍 Search teams or competitions…"
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
        />
      </div>

      {/* Pass ALL matches into the selected‐matches table */}
      <SelectedMatchTable matches={soccerMatches} user={user} now={now} />

      {/* Today / Live */}
      {renderMatches(todayMatches, 'Today / Live')}

      {/* Tomorrow */}
      {renderMatches(tomorrowMatches, 'Tomorrow')}
    </div>
      {/* Footer */}
      <Footer />
 
    </>
   
  );
};

export default SoccerPage;
