import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { MarketingLayout } from './components/MarketingLayout';
import Home from './pages/Home';
import { PageSkeleton } from './components/ui';
import { SessionSync } from './components/SessionSync';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const ScanHub = lazy(() => import('./pages/ScanHub'));
const UrineScan = lazy(() => import('./pages/UrineScan'));
const OvulationScan = lazy(() => import('./pages/OvulationScan'));
const ManualEntry = lazy(() => import('./pages/ManualEntry'));
const Result = lazy(() => import('./pages/Result'));
const Insights = lazy(() => import('./pages/Insights'));
const Records = lazy(() => import('./pages/Records'));
const Nearby = lazy(() => import('./pages/Nearby'));
const Ask = lazy(() => import('./pages/Ask'));
const Settings = lazy(() => import('./pages/Settings'));
const Lifestyle = lazy(() => import('./pages/Lifestyle'));
const Calendar = lazy(() => import('./pages/Calendar'));
const Login = lazy(() => import('./pages/auth/Login'));
const Register = lazy(() => import('./pages/auth/Register'));
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'));
const Account = lazy(() => import('./pages/auth/Account'));
const Compare = lazy(() => import('./pages/Compare'));
const ModelInfo = lazy(() => import('./pages/ModelInfo'));
const NotFound = lazy(() => import('./pages/NotFound'));

export default function App() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 pt-10"><PageSkeleton /></div>}>
      <SessionSync />
      <Routes>
        <Route element={<MarketingLayout />}>
          <Route index element={<Home />} />
        </Route>
        <Route element={<AppShell />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="scan" element={<ScanHub />} />
          <Route path="scan/urine" element={<UrineScan />} />
          <Route path="scan/ovulation" element={<OvulationScan />} />
          <Route path="scan/manual" element={<ManualEntry />} />
          <Route path="results/:id" element={<Result />} />
          <Route path="insights" element={<Insights />} />
          <Route path="records" element={<Records />} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="lifestyle" element={<Lifestyle />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password" element={<ResetPassword />} />
          <Route path="account" element={<Account />} />
          <Route path="compare/:id" element={<Compare />} />
          <Route path="model" element={<ModelInfo />} />
          <Route path="nearby" element={<Nearby />} />
          <Route path="ask" element={<Ask />} />
          <Route path="settings" element={<Settings />} />
          <Route path="history" element={<Navigate to="/records" replace />} />
          <Route path="ovulation" element={<Navigate to="/scan/ovulation" replace />} />
          <Route path="privacy" element={<Navigate to="/settings" replace />} />
          <Route path="terms" element={<Navigate to="/settings" replace />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
