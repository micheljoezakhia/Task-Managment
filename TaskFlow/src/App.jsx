import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import Layout from "./layout/Layout";

// Core pages
import HomePage from "./pages/Home";
import Projects from "./pages/Projects";
import DistributionsList from "./pages/Distribution";
import AfterSalesDashboard from "./pages/AfterSales";
import Customers from "./pages/Customers";
import Inventory from "./pages/Inventory";
import Cars from "./pages/Cars";
import CarDetailsPage from "./pages/CarDetails";
import Statistics from "./pages/Statistics";
import Settings from "./pages/Settings";
import LogisticsBookingsPage from "./components/ui/Cars/LogistictsBookingPage";
import Offers from "./pages/Offers";
import HRFormsPage from "./pages/HRFormsPage";
import PerformanceAppraisals from "./components/ui/HRForms/PerformanceAppraisals/PerformanceAppraisals";
import NewPerformanceAppraisal from "./components/ui/HRForms/PerformanceAppraisals/NewPerformanceAppraisal";
import ViewPerformanceAppraisal from "./components/ui/HRForms/PerformanceAppraisals/ViewPerformanceAppraisal";
import EditPerformanceAppraisal from "./components/ui/HRForms/PerformanceAppraisals/EditPerformanceAppraisal";
import OrderDetailsPage from "./components/ui/Inventory/OrderDetails";
import ProcurementDetailsPage from "./components/ui/Inventory/Procurement";
import TasksStats from "./components/ui/Statistics/Tasks/TasksStats";
import DistributionsStats from "./components/ui/Statistics/Distribution/DistributionsStats";
// Auth & Admin
import Login from "./pages/Login";
import { useAuth } from "./hooks/useAuth";
import ProtectedRoute from "./components/ui/ProtectedRoute";
import AdminAddUser from "./pages/Admin";
import QRClockPage from "./components/ui/HRForms/Attendance/QRClockPage";
// Logs & Safety
import DailyLogs from "./pages/DailyLogs";
import SafetyDashboard from "./pages/Safety";
import PassportsList from "./components/ui/Safety/SafetyPassports/PassportsList";
import RiskAssessment from "./components/ui/Safety/RiskAssessment";
import RiskAssessmentReport from "./components/ui/Safety/RiskAssessmentReport";
import RiskAssessmentSubmissions from "./components/ui/Safety/RiskAssessment/RiskAssessmentSubmissions";
import RiskAssessmentReportView from "./components/ui/Safety/RiskAssessment/RiskAssessmentReportView";
import PTWAdminFill from "./components/ui/Safety/PTW/PTWForm";
import PTWView from "./components/ui/Safety/PTW/PTWView";
import IncidentForm from "./components/ui/Safety/IncidentReport/IncidentForm";
import ViewIncident from "./components/ui/Safety/IncidentReport/InvestigationForm";
import ViewInvestigation from "./components/ui/Safety/IncidentReport/ViewInvestigation";
import UserTrainings from "./components/ui/Safety/SafetyPassports/Training/UserTrainings";
import CustomerProjects from "./components/ui/Customers/CustomerProjects";
import SafetyPassport from "./components/ui/Safety/SafetyPassports/SafetyPassport";
import StatisticsInventory from "./components/ui/Statistics/Inventory/StatisticsInventory";
import SurveyPublicPage from "./pages/SurveyPublicPage";
import CustomerSurveyAdmin from "./components/ui/HRForms/CustomerSurvey/CustomerSurveyAdmin";
import HRAttendanceAdmin from "./components/ui/HRForms/Attendance/HRAttendanceAdmin";

const App = () => {
  const { isLoggedIn } = useAuth();
  const isProduction = import.meta.env.PROD;
  const basename = isProduction ? "/TaskFlow" : "/";

  return (
    <Router basename={basename}>
      <Routes>
        {/* Public login route */}
        <Route
          path="/login"
          element={
            isLoggedIn === null ? (
              <div className="p-6 text-center text-gray-500">Loading...</div>
            ) : isLoggedIn ? (
              <Navigate to="/" replace />
            ) : (
              <Login />
            )
          }
        />
        {/* 🔓 PUBLIC SURVEY ROUTE (NO AUTH) */}
        <Route path="/survey/:token" element={<SurveyPublicPage />} />
        <Route path="/qr-clock" element={<QRClockPage />} />

        {/* Protected application routes */}
        <Route
          path="/*"
          element={
            isLoggedIn === null ? (
              <div className="p-6 text-center text-gray-500">Loading...</div>
            ) : isLoggedIn ? (
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        >
          {/* Main pages */}
          <Route index element={<HomePage />} />
          <Route path="projects" element={<Projects />} />
          <Route path="offers" element={<Offers />} />
          <Route path="Distributions" element={<DistributionsList/>} />
          <Route path="after-sales" element={<ProtectedRoute><AfterSalesDashboard /></ProtectedRoute>} />
          <Route path="customers" element={<Customers />} />
          <Route path="customers/:customerId" element={<CustomerProjects />} />
          <Route path="inventory" element={<Inventory />} />
          <Route path="cars" element={<Cars />} />
          <Route path="statistics" element={<Statistics />} />
          <Route path="cars/:carId" element={<CarDetailsPage />} />
          <Route path="logistics-bookings" element={<LogisticsBookingsPage />} />
          <Route path="settings" element={<Settings />} />
          <Route path="statistics/inventory" element={<StatisticsInventory />} />
          <Route path="statistics/distributions" element={<DistributionsStats />} />
          <Route path="statistics/tasks" element={<TasksStats />} />         
          <Route
            path="orders/:orderId"
            element={<OrderDetailsPage />}
          />
          <Route
            path="procurement/:procurementId"
            element={<ProcurementDetailsPage />}
          />

          {/* HR Forms */}
          <Route path="hr-forms" element={<HRFormsPage />} />

          <Route
            path="hr-forms/performance-appraisal"
            element={<PerformanceAppraisals />}
          />

          <Route
            path="hr-forms/performance-appraisal/new"
            element={<NewPerformanceAppraisal />}
          />

          <Route
            path="hr-forms/performance-appraisal/:id/edit"
            element={<EditPerformanceAppraisal />}
          />

          <Route
            path="hr-forms/performance-appraisal/:id"
            element={<ViewPerformanceAppraisal />}
          />
          <Route
            path="hr-forms/customer-surveys"
            element={<CustomerSurveyAdmin />}
          />
          <Route path="hr-forms/attendance" element={<HRAttendanceAdmin />} />
          {/* Admin pages */}
          <Route
            path="admin"
            element={
              <ProtectedRoute>
                <AdminAddUser />
              </ProtectedRoute>
            } 
          />

          {/* Daily Logs */}
          <Route
            path="daily-log"
            element={
              <ProtectedRoute>
                <DailyLogs />
              </ProtectedRoute>
            }
          />

          {/* Safety */}
          <Route path="safety" element={<SafetyDashboard />} />
          <Route path="safety/trainings" element={<UserTrainings />} />
          <Route path="safety/risk-assessment" element={<RiskAssessment />} />
          <Route path="safety/risk-assessment/edit/:id" element={<RiskAssessment />} />
          <Route path="safety/report/:id" element={<RiskAssessmentReport />} />
          <Route path="safety/risk-assessment/submissions/:id" element={<RiskAssessmentSubmissions />} />
          <Route
            path="safety/risk-assessment/:risk_assessment_id/reports/:report_id"
            element={<RiskAssessmentReportView />}
          />
          <Route path="safety/passports" element={<PassportsList />} />
          <Route path="safety/passport/:userId" element={<SafetyPassport />} />
          <Route path="safety/ptw/create/:risk_assessment_id" element={<PTWAdminFill />} />
          <Route path="safety/ptw/:id" element={<PTWView />} />
          <Route path="safety/incident-report" element={<IncidentForm />} />
          <Route path="safety/incident/:incident_id" element={<ViewIncident />} />
          <Route path="safety/incident/:incident_id/details" element={<ViewInvestigation />} />
        </Route>
      </Routes>
    </Router>
  );
};

export default App;