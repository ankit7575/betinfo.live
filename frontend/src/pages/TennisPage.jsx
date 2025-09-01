
import AppLayout from "../layout";
import React, { useEffect, useState, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import 'bootstrap/dist/css/bootstrap.min.css';
import '../components/Home/TipTable.css';
import Footer from "../components/Footer";
import { getTennisMatches }               from '../actions/matchaction';
import SelectedMatchTable                 from './sections/SelectedMatchTable';


const TennisPage = () => {
   const dispatch = useDispatch();
    const navigate = useNavigate();
    const { loading, error, tennisMatches = [] } = useSelector(s => s.match || {});
    const { user } = useSelector(s => s.user || {});
    const [searchTerm, setSearchTerm] = useState('');
  
    // 1️⃣ fetch on mount
    useEffect(() => {
      dispatch(getTennisMatches());
    }, [dispatch]);
  
    // 2️⃣ compute today boundaries once
    const { now, startOfToday, startOfTomorrow } = useMemo(() => {
      const n   = new Date();
      const sot = new Date(n); sot.setHours(0,0,0,0);
      const tom = new Date(sot.getTime() + 24*60*60*1000);
      return { now: n, startOfToday: sot, startOfTomorrow: tom };
    }, []);
  
    // 3️⃣ search helper
    const normalize = str => (str||'').toString().toLowerCase().replace(/[\s-]+/g,'');
    const passesSearch = m => {
      if (!searchTerm) return true;
      const term    = normalize(searchTerm);
      const players = m.eventName ||
        (m.matchRunners||[]).map(r => r.runnerName).join(' vs ');
      const comp    = m.competitionName || '';
      return normalize(players).includes(term) || normalize(comp).includes(term);
    };
  
    // 4️⃣ partition into Today/Live vs Tomorrow
    const { todayMatches, tomorrowMatches } = useMemo(() => {
      const t = [], tm = [];
      tennisMatches.forEach(m => {
        const d = new Date(m.openDate);
        if (d >= startOfToday && d < startOfTomorrow) {
          t.push(m);
        } else if (d >= startOfTomorrow && d < startOfTomorrow.getTime() + 24*60*60*1000) {
          tm.push(m);
        }
      });
      return { todayMatches: t, tomorrowMatches: tm };
    }, [tennisMatches, startOfToday, startOfTomorrow]);
  
    // 5️⃣ formatters + play handler
    const fmtDate = iso => new Date(iso).toLocaleDateString();
    const fmtTime = iso => new Date(iso).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
    const handleViewTip = (eventId, mk=[]) => {
      const mo = mk.find(x => x.marketName==='Match Odds');
      navigate(`/tennistip?eventId=${eventId}&marketId=${mo?.marketId||''}`);
    };
  
    // 6️⃣ render a scrollable table section
    const renderSection = (list, label) => {
      const shown = list.filter(passesSearch);
      if (!shown.length) {
        return <div className="text-center text-muted">No {label.toLowerCase()} matches.</div>;
      }
      return (
        <div className="mt-4">
          <h4 className="white">{label} Matches</h4>
          <div className="scrollable-table">
            <table className="table table-bordered glow-border mb-0">
              <thead className="table-dark">
                <tr>
                  <th>Players</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Status</th>
                  <th>Competition</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(m => {
                  const players = m.eventName ||
                    (m.matchRunners||[]).map(r => r.runnerName).join(' vs ');
                  const isLive  = new Date(m.openDate) <= now;
                  return (
                    <tr key={m.eventId}>
                      <td>{players}</td>
                      <td>{fmtDate(m.openDate)}</td>
                      <td>{fmtTime(m.openDate)}</td>
                      <td>
                        {isLive
                          ? <span className="badge bg-success">Live</span>
                          : <span className="badge bg-warning text-dark">Upcoming</span>}
                      </td>
                      <td>{m.competitionName || 'N/A'}</td>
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
        </div>
      );
    };
  
    if (loading) return <div className="text-center my-4">Loading tennis matches…</div>;
    if (error)   return <div className="text-danger text-center my-4">Error: {error}</div>;
  
  return (
    <>
     <AppLayout />
             <div className="container-fluid pt-4">
      {/* Search */}
      <div className="mb-3 search-box-dark">
        <input
          className="form-control form-control-lg search-dark-input"
          placeholder="🔍 Search players or competitions…"
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
        />
      </div>

      {/* Selected / redeemed matches */}
      <SelectedMatchTable matches={tennisMatches} user={user} now={now} />

      {/* Today / Live */}
      {renderSection(todayMatches, 'Today / Live')}

      {/* Tomorrow */}
      {renderSection(tomorrowMatches, 'Tomorrow')}
    </div>
      <Footer />
 
    </>
   
  );
};

export default TennisPage;
