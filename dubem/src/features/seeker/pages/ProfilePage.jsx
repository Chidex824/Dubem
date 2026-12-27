"use client";

import { useState } from "react";
import Field from "../../../components/Field.jsx";
import {
  changePassword,
  deleteAccount,
  resendVerification,
  updateMe,
} from "../../../api/client.js";
import { useAuth } from "../../../auth/AuthContext.jsx";
import { Link, useNavigate } from "../../../navigation/router-compat.jsx";

const EXPERIENCE_LEVELS = [
  { value: "", label: "Select experience level" },
  { value: "entry", label: "Student / Entry-level" },
  { value: "mid", label: "Mid-level" },
  { value: "senior", label: "Senior" },
  { value: "lead", label: "Lead / Principal" },
];

const AVAILABILITY_OPTIONS = [
  { value: "actively_looking", label: "Actively looking" },
  { value: "open_to_offers", label: "Open to offers" },
  { value: "not_looking", label: "Not looking right now" },
];

const WORK_MODES = [
  { value: "", label: "Any work mode" },
  { value: "remote", label: "Remote" },
  { value: "hybrid", label: "Hybrid" },
  { value: "onsite", label: "Onsite" },
];

const OPPORTUNITY_TYPES = [
  { value: "job", label: "Jobs" },
  { value: "internship", label: "Internships" },
  { value: "fellowship", label: "Fellowships" },
  { value: "volunteer", label: "Volunteer" },
];

export default function ProfilePage() {
  const { user, token, signIn } = useAuth();
  const navigate = useNavigate();
  const initialProfile = user?.profile || {};

  // Identity & bio
  const [name, setName] = useState(user?.name || "");
  const [headline, setHeadline] = useState(initialProfile.headline || "");
  const [experienceLevel, setExperienceLevel] = useState(initialProfile.experienceLevel || "");
  const [bio, setBio] = useState(initialProfile.bio || "");
  const [skills, setSkills] = useState(Array.isArray(initialProfile.skills) ? initialProfile.skills : []);
  const [skillInput, setSkillInput] = useState("");

  // Location & work preferences
  const [country, setCountry] = useState(initialProfile.country || "");
  const [city, setCity] = useState(initialProfile.city || "");
  const [availability, setAvailability] = useState(initialProfile.availability || "actively_looking");
  const [preferredWorkMode, setPreferredWorkMode] = useState(initialProfile.preferredWorkMode || "");
  const [preferredTypes, setPreferredTypes] = useState(
    Array.isArray(initialProfile.preferredTypes) ? initialProfile.preferredTypes : [],
  );

  // Links & contact
  const [phone, setPhone] = useState(initialProfile.phone || "");
  const [websiteUrl, setWebsiteUrl] = useState(initialProfile.websiteUrl || "");
  const [linkedinUrl, setLinkedinUrl] = useState(initialProfile.linkedinUrl || "");
  const [githubUrl, setGithubUrl] = useState(initialProfile.githubUrl || "");

  // Save state
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  // Verification resend state
  const [resending, setResending] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState("");

  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwError, setPwError] = useState("");
  const [pwMessage, setPwMessage] = useState("");
  const [pwSaving, setPwSaving] = useState(false);

  // Delete account state
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const checklist = [
    { label: "Verified email", done: Boolean(user?.emailVerified) },
    { label: "Full name", done: Boolean(name.trim()) },
    { label: "Headline or skills", done: Boolean(headline.trim() || skills.length > 0) },
    { label: "Location", done: Boolean(country.trim() || city.trim()) },
    { label: "Profile CV", done: Boolean(user?.hasCv) },
  ];
  const completedCount = checklist.filter((item) => item.done).length;
  const completeness = Math.round((completedCount / checklist.length) * 100);

  function addSkill(raw) {
    const parts = raw
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    if (!parts.length) return;
    setSkills((prev) => {
      const seen = new Set(prev.map((s) => s.toLowerCase()));
      const next = [...prev];
      for (const part of parts) {
        if (!seen.has(part.toLowerCase()) && next.length < 25) {
          seen.add(part.toLowerCase());
          next.push(part);
        }
      }
      return next;
    });
    setSkillInput("");
  }

  function removeSkill(target) {
    setSkills((prev) => prev.filter((s) => s !== target));
  }

  function toggleType(value) {
    setPreferredTypes((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value],
    );
  }

  async function submitProfile(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const updated = await updateMe({
        name: name.trim(),
        headline: headline.trim(),
        experienceLevel,
        bio: bio.trim(),
        skills,
        country: country.trim(),
        city: city.trim(),
        availability,
        preferredWorkMode,
        preferredTypes,
        phone: phone.trim(),
        websiteUrl: websiteUrl.trim(),
        linkedinUrl: linkedinUrl.trim(),
        githubUrl: githubUrl.trim(),
      });
      signIn(updated, token);
      setMessage("Profile saved.");
    } catch (err) {
      setError(err.message || "Could not update your profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handleResend() {
    if (!user?.email) return;
    setResending(true);
    setVerifyMsg("");
    try {
      const res = await resendVerification(user.email);
      setVerifyMsg(res?.detail || "Verification email sent.");
    } catch (err) {
      setVerifyMsg(err.message || "Could not resend verification email.");
    } finally {
      setResending(false);
    }
  }

  async function submitPassword(event) {
    event.preventDefault();
    setPwError("");
    setPwMessage("");
    if (newPassword !== confirmPassword) {
      setPwError("New passwords do not match.");
      return;
    }
    setPwSaving(true);
    try {
      const res = await changePassword(currentPassword, newPassword);
      setPwMessage(res?.detail || "Password updated.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPwError(err.message || "Could not update password.");
    } finally {
      setPwSaving(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    try {
      await deleteAccount();
      signIn(null, null);
      navigate("/");
    } catch (err) {
      setError(err.message || "Could not delete your account.");
      setDeleting(false);
    }
  }

  return (
    <section className="profile-stack" aria-labelledby="profile-heading">
      <div className="sec-head">
        <h3 id="profile-heading">Your profile</h3>
        <span className="note">{completeness}% complete</span>
      </div>

      {/* 4. Profile completeness & quick status */}
      <div className="card profile-progress">
        <div className="profile-progress-head">
          <strong>Profile completeness</strong>
          <span className="pill pill-info">{completedCount} of {checklist.length} done</span>
        </div>
        <div className="profile-bar" aria-hidden="true">
          <span style={{ width: `${completeness}%` }} />
        </div>
        <div className="profile-checks">
          {checklist.map((item) => (
            <span key={item.label} className={`pill ${item.done ? "pill-ok" : "pill-warn"}`}>
              {item.done ? "✓" : "•"} {item.label}
            </span>
          ))}
          {!user?.hasCv && (
            <Link className="btn btn-ghost btn-sm" to="/account/cv">
              Upload CV
            </Link>
          )}
        </div>
      </div>

      <form className="profile-stack" onSubmit={submitProfile}>
        {/* 1. Professional Identity & Bio */}
        <div className="card">
          <h3>Professional identity</h3>
          <p className="note">Shown to verified organizations when you apply on Dubem.</p>
          <div className="form">
            <div className="grid-2">
              <Field
                id="profile-name"
                name="name"
                label="Full name"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Field
                id="profile-headline"
                name="headline"
                label="Headline"
                placeholder="e.g. Frontend Developer | React & Next.js"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="profile-exp">Experience level</label>
              <select
                className="select"
                id="profile-exp"
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
              >
                {EXPERIENCE_LEVELS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="profile-bio">Short bio</label>
              <textarea
                className="textarea"
                id="profile-bio"
                maxLength={1000}
                placeholder="Tell employers about your background, strengths, and what you're looking for."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
              <span className="hint">{bio.length}/1000 characters</span>
            </div>

            <div className="field">
              <label htmlFor="profile-skill-input">Skills</label>
              <div className="skill-input-row">
                <input
                  className="input"
                  id="profile-skill-input"
                  placeholder="Add a skill (e.g. Python, Figma) and press Enter"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addSkill(skillInput);
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => addSkill(skillInput)}
                >
                  Add
                </button>
              </div>
              {skills.length > 0 && (
                <div className="skill-chips">
                  {skills.map((skill) => (
                    <span key={skill} className="skill-chip">
                      {skill}
                      <button
                        type="button"
                        aria-label={`Remove ${skill}`}
                        onClick={() => removeSkill(skill)}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 2. Location & Work Preferences */}
        <div className="card">
          <h3>Location &amp; work preferences</h3>
          <p className="note">Helps tailor opportunities and alert defaults to your preferences.</p>
          <div className="form">
            <div className="grid-2">
              <Field
                id="profile-country"
                name="country"
                label="Country"
                placeholder="e.g. Nigeria"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
              />
              <Field
                id="profile-city"
                name="city"
                label="City"
                placeholder="e.g. Lagos"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>

            <div className="grid-2">
              <div className="field">
                <label htmlFor="profile-availability">Availability</label>
                <select
                  className="select"
                  id="profile-availability"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                >
                  {AVAILABILITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="profile-mode">Preferred work mode</label>
                <select
                  className="select"
                  id="profile-mode"
                  value={preferredWorkMode}
                  onChange={(e) => setPreferredWorkMode(e.target.value)}
                >
                  {WORK_MODES.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <span className="lbl">Preferred opportunity types</span>
              <div className="pref-checks">
                {OPPORTUNITY_TYPES.map((opt) => (
                  <label key={opt.value}>
                    <input
                      type="checkbox"
                      checked={preferredTypes.includes(opt.value)}
                      onChange={() => toggleType(opt.value)}
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Links & Contact */}
        <div className="card">
          <h3>Links &amp; contact</h3>
          <p className="note">Optional links to share with employers.</p>
          <div className="form">
            <div className="grid-2">
              <Field
                id="profile-phone"
                name="phone"
                type="tel"
                label="Phone / WhatsApp"
                placeholder="+234 800 000 0000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <Field
                id="profile-website"
                name="websiteUrl"
                type="url"
                label="Portfolio / Website"
                placeholder="https://yoursite.com"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
              />
            </div>

            <div className="grid-2">
              <Field
                id="profile-linkedin"
                name="linkedinUrl"
                type="url"
                label="LinkedIn"
                placeholder="https://linkedin.com/in/username"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
              />
              <Field
                id="profile-github"
                name="githubUrl"
                type="url"
                label="GitHub"
                placeholder="https://github.com/username"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
              />
            </div>
          </div>
        </div>

        {error && <div className="banner banner-bad" role="alert"><div>{error}</div></div>}
        {message && <div className="banner banner-ok" role="status">{message}</div>}

        <div>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save profile"}
          </button>
        </div>
      </form>

      {/* 4. Account & Security */}
      <div className="card">
        <h3>Account &amp; email</h3>
        <div className="form">
          <div className="row" style={{ borderBottom: 0, paddingBlock: 4 }}>
            <div className="grow">
              <b>{user?.email || ""}</b>
              <div className="meta">
                <span className={`pill ${user?.emailVerified ? "pill-ok" : "pill-warn"}`}>
                  {user?.emailVerified ? "Verified" : "Unverified"}
                </span>
              </div>
            </div>
            {!user?.emailVerified && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={resending}
                onClick={handleResend}
              >
                {resending ? "Sending..." : "Resend verification email"}
              </button>
            )}
          </div>
          {verifyMsg && <div className="banner banner-info" role="status">{verifyMsg}</div>}
        </div>
      </div>

      <div className="card">
        <h3>Change password</h3>
        <form className="form" onSubmit={submitPassword}>
          <Field
            id="pw-current"
            name="currentPassword"
            type="password"
            label="Current password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
          <div className="grid-2">
            <Field
              id="pw-new"
              name="newPassword"
              type="password"
              label="New password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <Field
              id="pw-confirm"
              name="confirmPassword"
              type="password"
              label="Confirm new password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>
          {pwError && <div className="banner banner-bad" role="alert"><div>{pwError}</div></div>}
          {pwMessage && <div className="banner banner-ok" role="status">{pwMessage}</div>}
          <div>
            <button className="btn btn-ghost" type="submit" disabled={pwSaving}>
              {pwSaving ? "Updating..." : "Update password"}
            </button>
          </div>
        </form>
      </div>

      <div className="card danger-zone">
        <h4>Delete account</h4>
        <p className="note">
          Permanently remove your account, saved jobs, alerts, and profile data. This cannot be undone.
        </p>
        <div style={{ marginTop: 12 }}>
          {!confirmDelete ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setConfirmDelete(true)}
            >
              Delete my account
            </button>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={deleting}
                onClick={handleDeleteAccount}
              >
                {deleting ? "Deleting..." : "Yes, permanently delete"}
              </button>
              <button
                type="button"
                className="btn btn-quiet btn-sm"
                disabled={deleting}
                onClick={() => setConfirmDelete(false)}
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
