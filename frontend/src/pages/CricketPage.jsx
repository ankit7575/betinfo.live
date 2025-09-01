
import AppLayout from "../layout";
import React, { useEffect, useState, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { getMatches } from '../actions/matchaction';
import 'bootstrap/dist/css/bootstrap.min.css';
import '../components/Home/TipTable.css';
import Footer from "../components/Footer";
import SelectedMatchTable                 from '../components/Home/SelectedMatchTable';



const CricketPage = ({ sportId = 4 }) => {
   const dispatch = useDispatch();
    const navigate = useNavigate();
    const { loading, error, matches = [] } = useSelector(s => s.match || {});
    const { user } = useSelector(s => s.user || {});
    const [searchTerm, setSearchTerm] = useState('');
  
    // 1) Fetch matches once
    useEffect(() => {
      dispatch(getMatches(sportId));
    }, [dispatch, sportId]);
  
    // 2) Compute “now”, start of today & tomorrow
    const { now, startOfToday, startOfTomorrow } = useMemo(() => {
      const n = new Date();
      const sot = new Date(n);
      sot.setHours(0, 0, 0, 0);
      const som = new Date(sot.getTime() + 24*60*60*1000);
      return { now: n, startOfToday: sot, startOfTomorrow: som };
    }, []);
  
    // 3) Simple search helper
    const normalize = str => (str||'').toLowerCase().replace(/\s+/g,'');
    const passesSearch = m => {
      if (!searchTerm) return true;
      const term = normalize(searchTerm);
      const teams = m.eventName || (m.matchRunners||[]).map(r=>r.runnerName).join(' vs ');
      const comp  = m.competitionName||'';
      return normalize(teams).includes(term) || normalize(comp).includes(term);
    };
  
    // 4) Partition into Today/Live, Tomorrow, Upcoming
    const { todayMatches, tomorrowMatches, upcomingMatches } = useMemo(() => {
      const t = [], tm = [], up = [];
      matches.forEach(m => {
        const d = new Date(m.openDate);
        if (d >= startOfToday && d < startOfTomorrow) {
          t.push(m);
        } else if (d >= startOfTomorrow && d < startOfTomorrow.getTime()+24*60*60*1000) {
          tm.push(m);
        } else if (d >= startOfTomorrow.getTime()+24*60*60*1000) {
          up.push(m);
        }
      });
      return { todayMatches: t, tomorrowMatches: tm, upcomingMatches: up };
    }, [matches, startOfToday, startOfTomorrow]);
  
    // 5) Formatters + play handler
    const fmtDate = iso => new Date(iso).toLocaleDateString();
    const fmtTime = iso => new Date(iso).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
    const handlePlay = (eventId, markets=[]) => {
      const mo = markets.find(x => x.marketName === 'Match Odds');
      navigate(`/viewtip?eventId=${eventId}&marketId=${mo?.marketId||''}`);
    };
  
    // 6) Section renderer
    const renderSection = (list, label) => {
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
                const teams = m.eventName || (m.matchRunners||[]).map(r=>r.runnerName).join(' vs ');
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
                        onClick={() => handlePlay(m.eventId, m.markets)}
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
  
    if (loading) return <div className="text-center my-4">Loading matches…</div>;
    if (error)   return <div className="text-danger text-center my-4">Error: {error}</div>;
  
  return (
    <>
     <AppLayout />
           <div className="container-fluid">
                {/* Search */}
                <div className="mb-4 search-box-dark">
                  <input
                    className="form-control form-control-lg search-dark-input"
                    placeholder="🔍 Search teams or competitions…"
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                  />
                </div>
          
                {/* SelectedMatchTable */}
                <SelectedMatchTable matches={matches} user={user} now={now} />
          
                {/* Sections */}
                {renderSection(todayMatches,    'Today / Live')}
                {renderSection(tomorrowMatches, 'Tomorrow')}
                {renderSection(upcomingMatches, 'Upcoming')}
              </div>
      <Footer />
 
    </>
   
  );
};

export default CricketPage;

