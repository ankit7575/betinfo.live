// src/components/dashboard/pages/ods/AdminSoccerTable.jsx
import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  getSoccerMatches,
  updateMatchSelectedStatus,
  updateMatchAdminStatus
} from '../../../../actions/matchaction';
import Papa from 'papaparse';
import { saveAs } from 'file-saver';
import html2canvas from 'html2canvas';
import 'bootstrap/dist/css/bootstrap.min.css';
import './ViewAllMatches.css';

const statusOptions = [
  "",
  "Normal",
  "Rainy",
  "Delayed",
  "Pitch Issue",
  "Suspended",
  "Other"
];

export default function AdminSoccerTable({ sportId = 1 }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, soccerMatches = [] } = useSelector(state => state.match) || {};

  // Local state
  const [searchTerm, setSearchTerm] = useState('');
  const [optimisticMatches, setOptimisticMatches] = useState([]);
  const [selectedMatchIds, setSelectedMatchIds] = useState([]);
  const [selectUpdating, setSelectUpdating] = useState({});
  const [statusUpdating, setStatusUpdating] = useState({});
  const [bulkAdminStatus, setBulkAdminStatus] = useState('');
  const [bulkSelectUpdating, setBulkSelectUpdating] = useState(false);
  const [bulkStatusUpdating, setBulkStatusUpdating] = useState(false);

  const sportLabel = 'Soccer';

  // Fetch on mount
  useEffect(() => {
    dispatch(getSoccerMatches());
  }, [dispatch]);

  // Sync optimistic state on redux update
  useEffect(() => {
    setOptimisticMatches(soccerMatches);
    setSelectedMatchIds([]);
  }, [soccerMatches]);

  // Date bounds
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const tomorrowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  const tomorrowEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 23, 59, 59, 999);
  const isToday = d => d >= todayStart && d <= todayEnd;
  const isTomorrow = d => d >= tomorrowStart && d <= tomorrowEnd;

  // Search/filter
  const normalize = s => (s || '').toString().toLowerCase().replace(/[\s-]+/g, '');
  const searchFilter = m => {
    if (!searchTerm) return true;
    const term = normalize(searchTerm);
    const teams = m.eventName || m.matchRunners.map(r => r.runnerName).join(' vs ');
    return normalize(teams).includes(term)
      || normalize(m.competitionName || '').includes(term);
  };

  // Build & sort
  const allMatches = (optimisticMatches.length ? optimisticMatches : soccerMatches)
    .filter(m =>
      Array.isArray(m.matchRunners) &&
      m.matchRunners.length >= 2 &&
      !isNaN(new Date(m.openDate))
    );
  const liveMatches = allMatches
    .filter(m => new Date(m.openDate) <= now && searchFilter(m))
    .sort((a, b) => new Date(b.openDate) - new Date(a.openDate));
  const todayMatches = allMatches
    .filter(m => isToday(new Date(m.openDate)) && searchFilter(m))
    .sort((a, b) => new Date(a.openDate) - new Date(b.openDate));
  const tomorrowMatches = allMatches
    .filter(m => isTomorrow(new Date(m.openDate)) && searchFilter(m))
    .sort((a, b) => new Date(a.openDate) - new Date(b.openDate));
  const upcomingMatches = allMatches
    .filter(m => new Date(m.openDate) > tomorrowEnd && searchFilter(m))
    .sort((a, b) => new Date(a.openDate) - new Date(b.openDate));

  // Formatters
  const formatDate = dt => {
    const d = new Date(dt);
    return `${String(d.getDate()).padStart(2,'0')}-${String(d.getMonth()+1).padStart(2,'0')}-${d.getFullYear()}`;
  };
  const formatTime = dt =>
    new Date(dt).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
  const getMatchStatus = dt => new Date(dt) > now ? 'Upcoming' : 'Live';

  // JPG Export (like cricket table)
  const exportTableAsJPG = async (matchesList, label) => {
    const id = `hidden-jpg-table-${label.toLowerCase()}`;
    let hiddenTable = document.getElementById(id);
    if (!hiddenTable) {
      hiddenTable = document.createElement('div');
      hiddenTable.id = id;
      hiddenTable.style.position = 'fixed';
      hiddenTable.style.top = '-9999px';
      hiddenTable.style.background = 'white';
      hiddenTable.style.padding = "24px 12px";
      hiddenTable.style.zIndex = "9999";
      document.body.appendChild(hiddenTable);
    }
    let tableHtml = `
      <div style="
        max-width: 880px; 
        margin: 0 auto;
        background: #fff;
        border-radius: 20px;
        box-shadow: 0 8px 24px rgba(40,60,100,0.13);
        padding: 32px 20px 24px 20px;
        border: 1px solid #eaeaea;
      ">
        <h2 style="
          text-align:center;
          color:#1a345c;
          font-size:2.1rem;
          letter-spacing:.5px;
          margin:0 0 28px 0;
          font-weight: 800;
          font-family: 'Segoe UI',sans-serif;
          text-shadow:0 2px 10px rgba(40,40,90,.08);
        ">
          ${label} Soccer Matches
        </h2>
        <table style="
          border-collapse:separate;
          border-spacing:0;
          width:100%;
          font-family: 'Segoe UI',sans-serif;
          font-size:1.1rem;
          background:#f8fafc;
          border-radius: 16px;
          overflow: hidden;
          box-shadow:0 2px 16px #d0e6ff40;
        ">
          <thead>
            <tr style="background:linear-gradient(90deg,#2252a7,#2db0d2 92%);color:#fff;">
              <th style="padding:16px 12px; text-align:left; font-size:1.08em; border:none;">Teams</th>
              <th style="padding:16px 12px; text-align:left; font-size:1.08em; border:none;">Date</th>
              <th style="padding:16px 12px; text-align:left; font-size:1.08em; border:none;">Competition</th>
              <th style="padding:16px 12px; text-align:left; font-size:1.08em; border:none;">Sport</th>
              <th style="padding:16px 12px; text-align:left; font-size:1.08em; border:none;">Play</th>
            </tr>
          </thead>
          <tbody>
    `;
    for (let m of matchesList) {
      tableHtml += `
        <tr style="background:#fff;">
          <td style="padding:13px 12px; color:black; border:1.5px solid black; font-weight:500;">
            ${m.eventName || (m.matchRunners || []).map(r => r.runnerName).join(' vs ')}
          </td>
          <td style="padding:13px 12px;  color:black; border:1.5px solid black;">
            ${formatDate(m.openDate)}
          </td>
          <td style="padding:13px 12px;  color:black; border:1.5px solid black;">
            ${m.competitionName || ''}
          </td>
          <td style="padding:13px 12px;  color:black; border:1.5px solid black;">
            ${sportLabel}
          </td>
          <td style="padding:13px 12px;  color:black; border:1.5px solid black;">
            <a href="https://betinfo.live/viewtip?eventId=${m.eventId}&marketId=${m.markets?.[0]?.marketId || ''}"
              style="background:#2252a7;color:#fff;text-decoration:none;padding:6px 18px;border-radius:16px;display:inline-block;font-weight:600;font-size:1em;box-shadow:0 2px 8px #1560b733;"
              >Play</a>
          </td>
        </tr>
      `;
    }
    tableHtml += `
          </tbody>
        </table>
        <div style="font-size:12px;text-align:right;margin-top:15px;color:#98a5be;">
          Powered by betinfo.live
        </div>
      </div>
    `;
    hiddenTable.innerHTML = tableHtml;
    await html2canvas(hiddenTable, { backgroundColor: "#fff", scale: 2 }).then(canvas => {
      canvas.toBlob(blob => saveAs(blob, `${label.toLowerCase()}-matches.jpg`), 'image/jpeg', 0.98);
    });
    hiddenTable.innerHTML = '';
  };

  // Selection handlers
  const handleRowCheckbox = id =>
    setSelectedMatchIds(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
  const handleSelectAll = list => {
    const ids = list.map(m => m.eventId);
    setSelectedMatchIds(p => ids.every(id => p.includes(id)) ? [] : ids);
  };

  // Individual optimistic updates
  const handleSelectChange = async (id, sel) => {
    setSelectUpdating(u => ({ ...u, [id]: true }));
    setOptimisticMatches(p => p.map(m => m.eventId === id ? { ...m, selected: !sel } : m));
    try {
      await dispatch(updateMatchSelectedStatus({ eventId: id, selected: !sel }));
    } catch {
      // ignore
    }
    setSelectUpdating(u => ({ ...u, [id]: false }));
  };
  const handleAdminStatusChange = async (id, adm) => {
    setStatusUpdating(u => ({ ...u, [id]: true }));
    setOptimisticMatches(p => p.map(m => m.eventId === id ? { ...m, adminStatus: adm } : m));
    try {
      await dispatch(updateMatchAdminStatus({ eventId: id, adminStatus: adm }));
    } catch {
      // ignore
    }
    setStatusUpdating(u => ({ ...u, [id]: false }));
  };

  // Bulk actions
  const handleBulkSelect = async val => {
    setBulkSelectUpdating(true);
    setOptimisticMatches(p => p.map(m => selectedMatchIds.includes(m.eventId) ? { ...m, selected: val } : m));
    await Promise.all(
      selectedMatchIds.map(id =>
        dispatch(updateMatchSelectedStatus({ eventId: id, selected: val }))
      )
    );
    setBulkSelectUpdating(false);
  };
  const handleBulkStatus = async () => {
    if (!bulkAdminStatus) return;
    setBulkStatusUpdating(true);
    setOptimisticMatches(p => p.map(m => selectedMatchIds.includes(m.eventId) ? { ...m, adminStatus: bulkAdminStatus } : m));
    await Promise.all(
      selectedMatchIds.map(id =>
        dispatch(updateMatchAdminStatus({ eventId: id, adminStatus: bulkAdminStatus }))
      )
    );
    setBulkStatusUpdating(false);
    setBulkAdminStatus('');
  };

  // CSV export: only teams, date, time, competition, sport, play
  const exportCSV = (rows, filename) => {
    if (!rows.length) return alert('No rows to export!');
    const data = rows.map(r => ({
      teams: r.eventName || r.matchRunners.map(x => x.runnerName).join(' vs '),
      date: formatDate(r.openDate),
      time: formatTime(r.openDate),
      competition: r.competitionName,
      sport: sportLabel,
      play: `=HYPERLINK("https://betinfo.live/viewtip?eventId=${r.eventId}&marketId=${(r.markets || [])[0]?.marketId || ''}","start")`
    }));
    const csv = Papa.unparse(data, {
      columns: ['teams','date','time','competition','sport','play']
    });
    saveAs(new Blob([csv], { type: 'text/csv;charset=utf-8' }), filename);
  };
  const handleExportAll = () => exportCSV(allMatches, 'soccer_all.csv');
  const handleExportSelected = () =>
    exportCSV(allMatches.filter(m => selectedMatchIds.includes(m.eventId)), 'soccer_sel.csv');

  // Render one section’s table
  const renderTable = (list, label) => {
    const showAdmin = list.some(m => m.adminStatus && m.adminStatus !== 'Normal');
    const anySel = selectedMatchIds.length > 0;

    if (!list.length) return null;

    return (
      <div className="mb-5">
        <h3 className="text-light mb-3">{label} Matches</h3>
        <div className="mb-3">
          <button
            className="btn btn-info btn-sm"
            onClick={() => exportTableAsJPG(list, label)}
          >Export JPG</button>
        </div>
        {anySel && (
          <div className="d-flex gap-2 mb-3">
            <button
              className="btn btn-sm btn-success"
              disabled={bulkSelectUpdating}
              onClick={() => handleBulkSelect(true)}
            >{bulkSelectUpdating ? '…' : 'Bulk Select'}</button>
            <button
              className="btn btn-sm btn-outline-secondary"
              disabled={bulkSelectUpdating}
              onClick={() => handleBulkSelect(false)}
            >{bulkSelectUpdating ? '…' : 'Bulk Unselect'}</button>
            <select
              className="form-select form-select-sm"
              style={{ maxWidth: 160 }}
              value={bulkAdminStatus}
              onChange={e => setBulkAdminStatus(e.target.value)}
            >
              <option value="">Bulk Admin Status</option>
              {statusOptions.filter(Boolean).map(o => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
            <button
              className="btn btn-sm btn-warning"
              disabled={bulkStatusUpdating || !bulkAdminStatus}
              onClick={handleBulkStatus}
            >{bulkStatusUpdating ? '…' : 'Apply Status'}</button>
            <span className="text-light small">({selectedMatchIds.length} selected)</span>
          </div>
        )}

        <div className="mb-3">
          <button className="btn btn-outline-light btn-sm me-2" onClick={handleExportAll}>
            Export All
          </button>
          <button
            className="btn btn-warning btn-sm"
            onClick={handleExportSelected}
            disabled={!anySel}
          >Export Selected</button>
        </div>

        <div className="table-responsive scroll-match-list">
          <table className="table table-dark table-bordered table-hover">
            <thead>
              <tr>
                <th><input
                  type="checkbox"
                  checked={list.length > 0 && list.every(m => selectedMatchIds.includes(m.eventId))}
                  onChange={() => handleSelectAll(list)}
                /></th>
                <th>Teams</th>
                <th>Date</th>
                <th>Time</th>
                <th>Status</th>
                <th>Competition</th>
                <th>Sport</th>
                {showAdmin && <th>Pitch Status</th>}
                <th>Selected</th>
                <th>Admin Status</th>
                <th>Play</th>
                <th>Odds</th>
              </tr>
            </thead>
            <tbody>
              {list.map(m => {
                const teams = m.eventName || m.matchRunners.map(r => r.runnerName).join(' vs ');
                const sel = m.selected || false;
                const dObj = new Date(m.openDate);
                return (
                  <tr key={m.eventId}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedMatchIds.includes(m.eventId)}
                        onChange={() => handleRowCheckbox(m.eventId)}
                      />
                    </td>
                    <td>{teams}</td>
                    <td>
                      {formatDate(m.openDate)}<br/>
                      <span className="badge bg-info text-dark">
                        {isToday(dObj) ? 'Today' : isTomorrow(dObj) ? 'Tomorrow' : ''}
                      </span>
                    </td>
                    <td>{formatTime(m.openDate)}</td>
                    <td>
                      <span className={`badge ${
                        getMatchStatus(m.openDate) === 'Live'
                          ? 'bg-success'
                          : 'bg-warning text-dark'
                      }`}>
                        {getMatchStatus(m.openDate)}
                      </span>
                    </td>
                    <td>{m.competitionName || 'N/A'}</td>
                    <td>{sportLabel}</td>
                    {showAdmin && (
                      <td>
                        {m.adminStatus !== 'Normal' && (
                          <span className="badge bg-info text-dark">{m.adminStatus}</span>
                        )}
                      </td>
                    )}
                    <td>
                      <button
                        className={`btn btn-sm ${sel ? 'btn-success' : 'btn-outline-secondary'}`}
                        disabled={selectUpdating[m.eventId]}
                        onClick={() => handleSelectChange(m.eventId, sel)}
                      >
                        {selectUpdating[m.eventId] ? '…' : sel ? 'Yes' : 'No'}
                      </button>
                    </td>
                    <td>
                      <select
                        className="form-select form-select-sm"
                        value={m.adminStatus || ''}
                        disabled={statusUpdating[m.eventId]}
                        onChange={e => handleAdminStatusChange(m.eventId, e.target.value)}
                      >
                        {statusOptions.map(o => <option key={o} value={o}>{o || 'Normal'}</option>)}
                      </select>
                    </td>
                    <td>
                      <a
                        href={`https://betinfo.live/viewtip?eventId=${m.eventId}&marketId=${m.markets[0]?.marketId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-primary btn-sm"
                      >start</a>
                    </td>
                    <td>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => navigate('/dashboard/odds/add-data', {
                          state: {
                            eventId: m.eventId,
                            marketIds: m.markets.map(x => x.marketId).join(',')
                          }
                        })}
                      >Odds</button>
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

  if (loading) return <div>Loading soccer matches…</div>;
  if (
    !liveMatches.length &&
    !todayMatches.length &&
    !tomorrowMatches.length &&
    !upcomingMatches.length
  ) {
    return <div className="text-light p-4">No soccer matches found.</div>;
  }

  return (
    <>
      <Helmet>
        <title>Admin Soccer Matches | betinfo.live</title>
      </Helmet>
      <div className="container mt-4">
        <h1 className="text-light mb-4">Soccer Matches (Live, Today, Tomorrow, Upcoming)</h1>
        <div className="mb-4" style={{ maxWidth: 400 }}>
          <input
            className="form-control form-control-lg"
            type="text"
            placeholder="🔍 Search teams or competitions..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
        {renderTable(liveMatches, 'Live')}
        {renderTable(todayMatches, 'Today')}
        {renderTable(tomorrowMatches, 'Tomorrow')}
        {renderTable(upcomingMatches, 'Upcoming')}
      </div>
    </>
  );
}
