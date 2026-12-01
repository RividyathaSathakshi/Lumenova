import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import Landing from './pages/Landing';
import { Privacy, Terms } from './pages/Legal';
import Scan from './pages/Scan';
import History from './pages/History';
import Ovulation from './pages/Ovulation';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Landing />} />
        <Route path="scan" element={<Scan />} />
        <Route path="ovulation" element={<Ovulation />} />
        <Route path="history" element={<History />} />
        <Route path="privacy" element={<Privacy />} />
        <Route path="terms" element={<Terms />} />
        <Route path="*" element={<Landing />} />
      </Route>
    </Routes>
  );
}
