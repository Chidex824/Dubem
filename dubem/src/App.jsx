import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./layouts/AppShell.jsx";
import Home from "./pages/Home.jsx";
import About from "./pages/About.jsx";
import Contact from "./pages/Contact.jsx";
import Courses from "../courses/courses.jsx";
import Opportunities from "./features/jobs/pages/Opportunities.jsx";
import JobDetail from "./features/jobs/pages/JobDetail.jsx";
import Internships from "./features/jobs/pages/Internships.jsx";
import Fellowships from "./features/jobs/pages/Fellowships.jsx";
import ForOrgs from "./pages/ForOrgs.jsx";
import Login from "./features/auth/pages/Login.jsx";
import Signup from "./features/auth/pages/Signup.jsx";
import ForgotPassword from "./features/auth/pages/ForgotPassword.jsx";
import ResetPassword from "./features/auth/pages/ResetPassword.jsx";
import Privacy from "./pages/Privacy.jsx";
import Terms from "./pages/Terms.jsx";
import VerifyEmail from "./features/auth/pages/VerifyEmail.jsx";
import SeekerLayout from "./features/seeker/pages/SeekerLayout.jsx";
import ApplicationsPage from "./features/seeker/pages/ApplicationsPage.jsx";
import AlertsPage from "./features/seeker/pages/AlertsPage.jsx";
import SavedJobsPage from "./features/seeker/pages/SavedJobsPage.jsx";
import ProfilePage from "./features/seeker/pages/ProfilePage.jsx";
import CvPage from "./features/seeker/pages/CvPage.jsx";
import OrganizationLayout from "./features/organizations/pages/OrganizationLayout.jsx";
import OrganizationDashboard from "./features/organizations/pages/OrganizationDashboard.jsx";
import OrganizationAnalytics from "./features/organizations/pages/OrganizationAnalytics.jsx";
import OrganizationProfile from "./features/organizations/pages/OrganizationProfile.jsx";
import Admin from "./pages/Admin.jsx";
import RequiredRole from "./auth/RequiredRole.jsx";

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/courses" element={<Courses />} />
        <Route path="/opportunities" element={<Opportunities />} />
        <Route path="/jobs" element={<Opportunities type="job" title="Jobs" />} />
        <Route path="/internships" element={<Internships />} />
        <Route path="/fellowships" element={<Fellowships />} />
        <Route path="/jobs/:slug" element={<JobDetail />} />
        <Route path="/for-organizations" element={<ForOrgs />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/account" element={<RequiredRole roles={["seeker"]}><SeekerLayout /></RequiredRole>}>
          <Route index element={<Navigate to="applications" replace />} />
          <Route path="applications" element={<ApplicationsPage />} />
          <Route path="alerts" element={<AlertsPage />} />
          <Route path="saved-jobs" element={<SavedJobsPage />} />
          <Route path="cv" element={<CvPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>
        <Route path="/organization" element={<RequiredRole roles={["org"]}><OrganizationLayout /></RequiredRole>}>
          <Route index element={<Navigate to="listings" replace />} />
          <Route path="listings" element={<OrganizationDashboard />} />
          <Route path="analytics" element={<OrganizationAnalytics />} />
          <Route path="profile" element={<OrganizationProfile />} />
        </Route>
        <Route path="/post" element={<RequiredRole roles={["org"]}><Navigate to="/organization/listings" replace /></RequiredRole>} />
        <Route path="/admin" element={<RequiredRole roles={["admin"]}><Admin /></RequiredRole>} />
      </Route>
    </Routes>
  );
}