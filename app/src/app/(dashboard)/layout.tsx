import { DashboardLoader } from '@/components/DashboardLoader';

// The map, sidebar and socket live in this layout so they persist across /event/* navigation.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    return <DashboardLoader>{children}</DashboardLoader>;
}
