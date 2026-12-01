import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '../components/ui';

export default function NotFound() {
  return (
    <EmptyState
      icon={<Compass size={24} strokeWidth={1.75} />}
      title="Page not found"
      action={<Link to="/dashboard" className="btn btn-primary">Go to dashboard</Link>}
    >
      The page you are looking for does not exist.
    </EmptyState>
  );
}
