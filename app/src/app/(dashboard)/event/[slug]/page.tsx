import { EventDetailRoute } from '@/components/EventDetailRoute';

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    return <EventDetailRoute eventKey={decodeURIComponent(slug)} />;
}
