import { useState, type FormEvent } from 'react';
import { email, formEndpoint } from '../data/profile';

type Status = 'idle' | 'sending' | 'sent' | 'failed';

export function ContactForm() {
  const [status, setStatus] = useState<Status>('idle');

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setStatus('sending');
    try {
      const res = await fetch(formEndpoint, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new FormData(form),
      });
      if (!res.ok) throw new Error(String(res.status));
      form.reset();
      setStatus('sent');
    } catch {
      setStatus('failed');
    }
  };

  return (
    <form onSubmit={submit}>
      <label>Name<input name="name" autoComplete="name" required /></label>
      <label>Email<input name="email" type="email" autoComplete="email" required /></label>
      <label>Message<textarea name="message" rows={5} minLength={10} required /></label>
      <button className="wood" disabled={status === 'sending'}>{status === 'sending' ? 'Sending…' : 'Send message'}</button>
      <p role="status" className="status">
        {status === 'sent' && 'Message sent. I usually reply within 24 hours.'}
        {status === 'failed' && <>That did not send. Please email me at <a href={`mailto:${email}`}>{email}</a>.</>}
      </p>
    </form>
  );
}
