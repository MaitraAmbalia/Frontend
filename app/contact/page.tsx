import ContactSection from "@/components/sections/ContactSection/ContactSection";

export default function ContactPage() {
    return (
        <main style={{ minHeight: "100vh", background: "#0b0d17" }}>
            <div aria-hidden="true" style={{ position: "fixed", inset: 0, background: "url('/bg.svg') center / cover", opacity: 0.5 }} />
            <ContactSection />
        </main>
    );
}
