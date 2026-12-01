import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { MarketingLayout } from './components/MarketingLayout';
import Home from './pages/Home';
import { PageSkeleton } from './components/ui';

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
const NotFound = lazy(() => import('./pages/NotFound'));

export default function App() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 pt-10"><PageSkeleton /></div>}>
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
