"use client";

import { useRef, useState, type FormEvent } from 'react';
import { CONTACT_EMAIL } from '@/lib/config/contact';
import styles from './ContactSection.module.scss';

type Field = 'name' | 'email' | 'message';

export default function ContactSection() {
    const dialog = useRef<HTMLDialogElement>(null);
    const submit = useRef<HTMLButtonElement>(null);
    const inFlight = useRef(false);
    const [sending, setSending] = useState(false);
    const [replyAddress, setReplyAddress] = useState('');
    const [failure, setFailure] = useState('');
    const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (inFlight.current) return;
        const form = event.currentTarget;
        const data = new FormData(form);
        const name = String(data.get('name') ?? '').trim();
        const email = String(data.get('email') ?? '').trim();
        const message = String(data.get('message') ?? '').trim();
        const invalid: typeof errors = {};
        if (!name) invalid.name = 'Enter your name.';
        if (!email || !form.querySelector<HTMLInputElement>('#email')?.validity.valid || !email.split('@')[1]?.includes('.')) {
            invalid.email = 'Enter a valid email address so we can reply.';
        }
        if (!message) invalid.message = 'Write a message for the team.';
        setErrors(invalid);
        setFailure('');
        const firstError = Object.keys(invalid)[0];
        if (firstError) {
            form.querySelector<HTMLElement>('#' + firstError)?.focus();
            return;
        }

        inFlight.current = true;
        setSending(true);
        try {
            const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/contact`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, message }),
                signal: AbortSignal.timeout(30000),
            });
            if (response.status === 429) {
                setFailure('Too many messages. Please wait 15 minutes or email us directly.');
                return;
            }
            const result = await response.json();
            if (response.status === 400 && ['name', 'email', 'message'].includes(result.field)) {
                setErrors({ [result.field]: result.message });
                form.querySelector<HTMLElement>('#' + result.field)?.focus();
                return;
            }
            if (!response.ok || result.status !== 'success') throw new Error('Delivery unconfirmed');
            setReplyAddress(email);
            dialog.current?.showModal();
            form.reset();
        } catch {
            setFailure('We couldn’t confirm delivery. Your message is still here. Try again or email us directly.');
        } finally {
            inFlight.current = false;
            setSending(false);
        }
    }

    function fieldProps(field: Field) {
        return {
            id: field, name: field, required: true, readOnly: sending,
            'aria-invalid': Boolean(errors[field]),
            'aria-describedby': errors[field] ? field + '-error' : undefined,
            onChange: () => {
                if (errors[field]) setErrors(previous => ({ ...previous, [field]: undefined }));
                if (failure) setFailure('');
            },
        };
    }

    return (
        <section className={styles.contactSection} id="contact">
            <dialog className={styles.confirmation} ref={dialog} aria-labelledby="sent-title"
                aria-describedby="sent-detail" onClose={() => submit.current?.focus()}>
                <svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true" fill="none">
                    <path d="M8 61C35 86 106 63 108 29C109 10 90 6 79 10" stroke="#7faae0" strokeDasharray="2 5" strokeLinecap="round" strokeWidth="2"/>
                    <g transform="rotate(-12 60 39)" stroke="#acdaff" strokeWidth="2.5" strokeLinejoin="round">
                        <rect x="31" y="19" width="58" height="41" rx="7" fill="#1b3356"/>
                        <path d="M32 24L56 42Q60 45 64 42L88 24M32 56L51 39M88 56L69 39"/>
                    </g>
                    <circle cx="84" cy="54" r="15" fill="#a4e7d1" stroke="#101b30" strokeWidth="3"/>
                    <path d="M78 54L82 58L90 50" stroke="#11283a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M19 12L21 19L28 21L21 23L19 30L17 23L10 21L17 19Z" fill="#ffc767"/>
                </svg>
                <h2 id="sent-title">Message sent</h2>
                <p id="sent-detail">Thanks for reaching out to HackaMined. We’ll reply to <strong>{replyAddress}</strong>.</p>
                <button type="button" className={styles.submitBtn} onClick={() => dialog.current?.close()}>Done</button>
            </dialog>
            <div className={styles.sectionContent}>
                <h1 className={styles.sectionTitle}>CONTACT US</h1>
                <div className={styles.contactContainer}>
                    <form className={styles.formCard} onSubmit={handleSubmit} noValidate aria-busy={sending}>
                        <div className={styles.formGroup}>
                            <label htmlFor="name">Name</label>
                            <input {...fieldProps('name')} autoComplete="name" maxLength={100} placeholder="Your name" />
                            {errors.name && <span id="name-error" role="alert">{errors.name}</span>}
                        </div>
                        <div className={styles.formGroup}>
                            <label htmlFor="email">Email</label>
                            <input {...fieldProps('email')} type="email" autoComplete="email" maxLength={254} placeholder="you@example.com" />
                            {errors.email && <span id="email-error" role="alert">{errors.email}</span>}
                        </div>
                        <div className={styles.formGroup}>
                            <label htmlFor="message">Message</label>
                            <textarea {...fieldProps('message')} maxLength={5000} placeholder="How can we help you?" />
                            {errors.message && <span id="message-error" role="alert">{errors.message}</span>}
                        </div>
                        {failure && (
                            <p className={styles.failure} role="alert">
                                {failure} <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
                            </p>
                        )}
                        <button ref={submit} type="submit" className={styles.submitBtn} disabled={sending}>
                            {sending ? 'Sending…' : failure ? 'Try again' : 'Send message'}
                        </button>
                    </form>

                    <div className={styles.infoCard}>
                        <div className={styles.infoItem}>
                            <h3>General Inquiries</h3>
                            <p>
                                Have a question about the hackathon? <br />
                                Email us at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
                            </p>
                        </div>

                        <div className={styles.infoItem}>
                            <h3>Join the Community</h3>
                            <p>
                                Connect with other hackers, find teammates, and get the latest updates on our Discord server.
                            </p>
                            <a href="https://discord.gg/mSh382QpJJ" target="_blank" rel="noopener noreferrer" className={styles.discordBtn}>
                                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 127.14 96.36">
                                    <path d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.11,77.11,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1A105.25,105.25,0,0,0,126.6,80.22c2.91-23.23-1.52-46.59-18.9-72.15ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,46,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.25,60,73.25,53s5.18-12.74,11.44-12.74S96.23,46,96.12,53,91.08,65.69,84.69,65.69Z" />
                                </svg>
                                JOIN DISCORD
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
