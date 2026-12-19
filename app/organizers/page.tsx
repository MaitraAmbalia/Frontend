import OrganizersSection from "@/components/sections/OrganizersSection/OrganizersSection";
import type { Metadata } from 'next';

export const metadata: Metadata = {
    title: 'Organizing Team | Hackamined 2.0 — 2027',
    description: 'Meet the team behind Hackamined 2.0 — 2027.',
};

export default function OrganizersPage() {
    return (
        <main>
            <OrganizersSection />
        </main>
    );
}
