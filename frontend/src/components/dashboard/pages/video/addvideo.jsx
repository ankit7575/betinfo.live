import React, { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { uploadVideo, clearErrors } from "../../../../actions/videoActions";
import "./AddVideo.css";

const AddVideo = () => {
  const dispatch = useDispatch();

  // Local form state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [videoFile, setVideoFile] = useState(null);
  const [successMsg, setSuccessMsg] = useState("");

  // Redux slice
  const { loading, video, error } = useSelector(
    (state) => state.videoUpload || {}
  );

  // On error → show then clear
  useEffect(() => {
    if (error) {
      setSuccessMsg("");
      dispatch(clearErrors());
    }
  }, [error, dispatch]);

  // On successful upload → clear form & show success
  useEffect(() => {
    if (video) {
      setSuccessMsg("✅ Video uploaded successfully!");
      setTitle("");
      setCategory("");
      setSourceText("");
      setVideoFile(null);
    }
  }, [video]);

  const onFileChange = (e) => {
    if (e.target.files?.[0]) {
      setVideoFile(e.target.files[0]);
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (!videoFile) {
      alert("Please select a video file");
      return;
    }
    dispatch(uploadVideo(title, category, sourceText, videoFile));
  };

  return (
    <div className="add-video-card">
      <h2 className="card-title">Upload New Video</h2>

      {error && <div className="message error">{error}</div>}
      {successMsg && <div className="message success">{successMsg}</div>}

      <form onSubmit={onSubmit} className="add-video-form">
        <div className="form-group">
          <label>Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            placeholder="Enter title"
          />
        </div>

        <div className="form-group">
          <label>Category</label>
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            required
            placeholder="e.g. Tutorial, Promo"
          />
        </div>

        <div className="form-group">
          <label>Source Text</label>
          <textarea
            rows={4}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            required
            placeholder="Text to convert to speech..."
          />
        </div>

        <div className="form-group">
          <label>Video File</label>
          <input
            type="file"
            accept="video/*"
            onChange={onFileChange}
            required
          />
        </div>

        <button type="submit" className="btn" disabled={loading}>
          {loading ? "Uploading…" : "Upload Video"}
        </button>
      </form>
    </div>
  );
};

export default AddVideo;
