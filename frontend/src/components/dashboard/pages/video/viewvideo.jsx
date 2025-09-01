// client/src/components/ViewAllVideos.jsx

import React, { useEffect, useState, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  getAllVideos,
  generateAudio,
  updateVideo,
  deleteVideo
} from '../../../../actions/videoActions';
import { getMediaUrl } from '../../../../utils/urlHelpers';
import './ViewAllVideos.css';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी'   },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch'  },
  { code: 'es', label: 'Español'  },
  { code: 'zh', label: '中文'      },
];

export default function ViewAllVideos() {
  const dispatch = useDispatch();
  const { loading, videos = [], error } = useSelector(
    state => state.getAllVideos
  ) || {};
  const [selectedCategory, setSelectedCategory] = useState('All');

  useEffect(() => {
    dispatch(getAllVideos());
  }, [dispatch]);

  const categories = ['All', ...new Set(videos.map(v => v.category))];
  const filtered = selectedCategory === 'All'
    ? videos
    : videos.filter(v => v.category === selectedCategory);

  return (
    <div className="video-list-page">
      <h1>All Videos</h1>

      <div className="category-buttons">
        {categories.map(cat => (
          <button
            key={cat}
            className={selectedCategory === cat ? 'active' : ''}
            onClick={() => setSelectedCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {loading && <p className="status">Loading videos…</p>}
      {error   && <p className="status error">{error}</p>}
      {!loading && !error && filtered.length === 0 &&
        <p className="status">No videos in this category.</p>
      }

      <div className="video-list">
        {filtered.map(video => (
          <VideoItem key={video.id || video._id} video={video} />
        ))}
      </div>
    </div>
  );
}

function VideoItem({ video }) {
  const dispatch = useDispatch();
  const videoRef = useRef(null);
  const audioRef = useRef(null);
  const videoUrl = getMediaUrl(video.videoUrl || video.videoPath);

  const [lang, setLang] = useState(video.audioTracks?.[0]?.lang || 'en');
  const [audioSrc, setAudioSrc] = useState(() => {
    const t = video.audioTracks?.find(t => t.lang === lang);
    return t ? getMediaUrl(t.url) : '';
  });

  // Sync video <> audio
  useEffect(() => {
    const v = videoRef.current, a = audioRef.current;
    if (!v || !a) return;
    const onPlay   = () => { a.currentTime = v.currentTime; a.play().catch(() => {}); };
    const onPause  = () => a.pause();
    const onSeek   = () => { a.currentTime = v.currentTime; };
    const onTime   = () => { a.currentTime = v.currentTime; };
    v.addEventListener('play', onPlay);
    v.addEventListener('pause', onPause);
    v.addEventListener('seeked', onSeek);
    v.addEventListener('timeupdate', onTime);
    return () => {
      v.removeEventListener('play', onPlay);
      v.removeEventListener('pause', onPause);
      v.removeEventListener('seeked', onSeek);
      v.removeEventListener('timeupdate', onTime);
    };
  }, []);

  // Reload audio when source changes
  useEffect(() => {
    if (audioRef.current) audioRef.current.load();
  }, [audioSrc]);

  // Handle audio language change
  const handleAudioChange = async e => {
    const newLang = e.target.value;
    setLang(newLang);

    const existing = video.audioTracks?.find(t => t.lang === newLang);
    if (existing) {
      setAudioSrc(getMediaUrl(existing.url));
    } else {
      try {
        const { audioUrl: fetched } = await dispatch(
          generateAudio(video.id || video._id, newLang)
        );
        setAudioSrc(getMediaUrl(fetched));
      } catch {
        alert('Failed to generate audio');
        return;
      }
    }

    // Restart playback
    const v = videoRef.current, a = audioRef.current;
    v.currentTime = 0;
    a.currentTime = 0;
    v.play().catch(() => {});
  };

  // Handle inline edit
  const handleEdit = async () => {
    const newTitle = prompt('New title:', video.title);
    if (!newTitle) return;
    const newCategory = prompt('New category:', video.category);
    if (!newCategory) return;
    const newText = prompt('New source text:', video.sourceText);
    if (!newText) return;

    try {
      await dispatch(
        updateVideo(video.id || video._id, {
          title: newTitle,
          category: newCategory,
          sourceText: newText
        })
      );
      alert('Video updated');
      dispatch(getAllVideos());
    } catch {
      alert('Update failed');
    }
  };

  // Handle delete
  const handleDelete = async () => {
    if (!window.confirm('Delete this video?')) return;
    try {
      await dispatch(deleteVideo(video.id || video._id));
      alert('Video deleted');
      dispatch(getAllVideos());
    } catch {
      alert('Delete failed');
    }
  };

  return (
    <div className="video-item">
      <div className="video-wrapper">
        <video
          ref={videoRef}
          src={videoUrl}
          controls
          className="video-player"
        />
        <div className="audio-selector">
          <select value={lang} onChange={handleAudioChange}>
            {LANGUAGES.map(({ code, label }) => (
              <option key={code} value={code}>{label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* hidden audio track */}
      <audio ref={audioRef} src={audioSrc} style={{ display: 'none' }} />

      <div className="video-actions">
        <button onClick={handleEdit} className="btn edit">Edit</button>
        <button onClick={handleDelete} className="btn delete">Delete</button>
      </div>
    </div>
  );
}
