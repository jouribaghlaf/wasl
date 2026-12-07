import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/ui/States';
import { Button } from '@/components/ui/Button';

export function NotFoundPage() {
  return (
    <div className="card mx-auto mt-10 max-w-lg">
      <EmptyState title="الصفحة غير موجودة" description="تحقق من الرابط أو عد إلى النظرة العامة." action={<Link to="/"><Button variant="primary">العودة للرئيسية</Button></Link>} />
    </div>
  );
}
