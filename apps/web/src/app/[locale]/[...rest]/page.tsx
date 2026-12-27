import { notFound } from 'next/navigation';

// Rendered on demand so that made-up URLs are never stored in the cache.
export const dynamic = 'force-dynamic';

export default function UnknownPage() {
  notFound();
}
