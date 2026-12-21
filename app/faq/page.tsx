import React from 'react';
import FAQSection from '@/components/sections/FAQSection/FAQSection';

export default function FAQPage() {
    return (
        <main>
            <div style={{ paddingTop: '80px' }}> {/* Add padding for fixed header */}
                <FAQSection />
            </div>
        </main>
    );
}
