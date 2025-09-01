import React, { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { updatePassword, clearErrors } from "../../../actions/userAction";
import "./ProfileSection.css";

const ProfileSection = ({ user }) => {
  const dispatch = useDispatch();
  const { loading, error, isUpdated } = useSelector(state => state.profileUpdate || {});
  
  const [showForm, setShowForm] = useState(false);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (error) {
      setMessage(error);
      dispatch(clearErrors());
    }
    if (isUpdated) {
      setMessage("Password updated successfully.");
      // reset form
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowForm(false);
    }
  }, [error, isUpdated, dispatch]);

  const submitHandler = e => {
    e.preventDefault();
    dispatch(updatePassword({ oldPassword, newPassword, confirmPassword }));
  };

  if (!user) {
    return <div className="no-data">No user data available.</div>;
  }

  return (
    <div className="profile-container">
      <div className="profile-header">
        <h2>Profile</h2>
      </div>
      <div className="profile-details">
        <table>
          <tbody>
            <tr>
              <td className="profile-label">Email:</td>
              <td>{user.email}</td>
            </tr>
            <tr>
              <td className="profile-label">Phone Number:</td>
              <td>{user.whatsappNumber}</td>
            </tr>
            <tr>
              <td className="profile-label">Status:</td>
              <td>{user.isActive ? "Active" : "Inactive"}</td>
            </tr>
          </tbody>
        </table>

        <button
          className="btn-change-pass"
          onClick={() => {
            setShowForm(!showForm);
            setMessage("");
          }}
        >
          {showForm ? "Cancel" : "Change Password"}
        </button>

        {showForm && (
          <form className="password-form" onSubmit={submitHandler}>
            {message && <div className={`form-message ${error ? "error" : "success"}`}>{message}</div>}
            <div className="form-group">
              <label>Old Password</label>
              <input
                type="password"
                value={oldPassword}
                onChange={e => setOldPassword(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>New Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>
            <div className="form-group">
              <label>Confirm New Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>
            <button type="submit" className="btn-submit" disabled={loading}>
              {loading ? "Updating…" : "Update Password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default ProfileSection;
