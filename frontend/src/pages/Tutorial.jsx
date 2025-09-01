import React, { useEffect, useRef, useState, useCallback, memo } from 'react';
import AppLayout from '../layout';
import Footer from '../components/Footer';
import { useDispatch, useSelector } from 'react-redux';
import { getAllVideos, generateAudio } from '../actions/videoActions';
import { getMediaUrl } from '../utils/urlHelpers';
import { Spinner, Form } from 'react-bootstrap';
import 'bootstrap/dist/css/bootstrap.min.css';
import './Tutorial.css';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
  { code: 'es', label: 'Español' },
  { code: 'zh', label: '中文' },
];

export default function Tutorial() {
  const dispatch = useDispatch();
  const { loading, videos = [], error } = useSelector(s => s.getAllVideos) || {};
  const [category, setCategory] = useState('All');

  useEffect(() => {
    dispatch(getAllVideos());
  }, [dispatch]);

  const cats = ['All', ...new Set(videos.map(v => v.category).filter(Boolean))];
  const filtered = category === 'All'
    ? videos
    : videos.filter(v => v.category === category);

  return (
    <>
      <AppLayout />
      <main className="tutorial-container">
        <h1 className="tutorial-title">Tutorial Videos</h1>

        <div className="category-buttons">
          {cats.map(cat => (
            <button
              key={cat}
              className={`category-btn ${cat === category ? 'active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading && (
          <div className="status">
            <Spinner animation="border" /> Loading…
          </div>
        )}
        {error && <div className="status error">{error}</div>}
        {!loading && !error && filtered.length === 0 && (
          <div className="status">No videos found in “{category}”.</div>
        )}

        <section className="video-list row">
          {filtered.map(video => (
            <div key={video._id} className="col-6 mb-4">
              <MemoVideoRow video={video} />
            </div>
          ))}
        </section>
      </main>
      <Footer />
    </>
  );
}

const VideoRow = ({ video }) => {
  const dispatch = useDispatch();
  const videoRef = useRef();
  const audioRef = useRef();
  const [lang, setLang] = useState(video.audioTracks?.[0]?.lang || 'en');
  const [audioSrc, setAudioSrc] = useState(() => {
    const track = video.audioTracks?.find(t => t.lang === lang);
    return track ? getMediaUrl(track.url) : '';
  });
  const [loadingAudio, setLoadingAudio] = useState(false);

  useEffect(() => {
    const v = videoRef.current, a = audioRef.current;
    if (!v || !a) return;
    const sync = () => { a.currentTime = v.currentTime; };
    v.addEventListener('play',   () => { a.currentTime = v.currentTime; a.play().catch(()=>{}); });
    v.addEventListener('pause',  () => a.pause());
    v.addEventListener('seeked', sync);
    v.addEventListener('timeupdate', sync);
    return () => {
      v.removeEventListener('play', sync);
      v.removeEventListener('pause', sync);
      v.removeEventListener('seeked', sync);
      v.removeEventListener('timeupdate', sync);
    };
  }, []);

  useEffect(() => {
    audioRef.current?.load();
  }, [audioSrc]);

  const onLangSelect = useCallback(async newLang => {
    if (newLang === lang) return;
    setLoadingAudio(true);
    setLang(newLang);

    const existing = video.audioTracks?.find(t => t.lang === newLang);
    if (existing) {
      setAudioSrc(getMediaUrl(existing.url));
    } else {
      try {
        const { audioUrl } = await dispatch(generateAudio(video._id, newLang));
        setAudioSrc(getMediaUrl(audioUrl));
      } catch {
        alert('Could not generate audio.');
      }
    }

    videoRef.current.currentTime = 0;
    audioRef.current.currentTime = 0;
    videoRef.current.play().catch(() => {});
    setLoadingAudio(false);
  }, [dispatch, lang, video]);

  return (
    <div className="video-item w-100">
      <div className="video-thumb">
        <video
          ref={videoRef}
          src={getMediaUrl(video.videoUrl || video.videoPath)}
          poster={getMediaUrl(video.thumbnailUrl || '')}
          controls
        />
        <div className="lang-overlay">
          <Form.Select
            size="sm"
            value={lang}
            onChange={e => onLangSelect(e.target.value)}
            disabled={loadingAudio}
          >
            {LANGUAGES.map(({ code, label }) => (
              <option key={code} value={code}>{label}</option>
            ))}
          </Form.Select>
          {loadingAudio && (
            <Spinner animation="border" size="sm" className="overlay-spinner" />
          )}
        </div>
      </div>
     
      <audio ref={audioRef} src={audioSrc} hidden />
    </div>
  );
};

const MemoVideoRow = memo(VideoRow);
