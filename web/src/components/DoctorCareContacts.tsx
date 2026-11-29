import { useEffect, useState } from 'react';
import { api } from '../store/auth';

type Contact = { id: string; fullName: string; role: 'PATIENT' | 'NURSE'; phone: string };
type Message = { id: string; contentType: string; contentUrlOrText: string; sentAt: string; sender: { fullName: string } };

export function DoctorCareContacts() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [active, setActive] = useState<{ contact: Contact; threadId: string } | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [note, setNote] = useState('');
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    const refresh = () => void api('GET', '/care-contacts').then(data => { if (mounted) setContacts(data); }).catch(error => { if (mounted) setNote(error.message); });
    refresh();
    const timer = window.setInterval(refresh, 10000);
    return () => { mounted = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (!active) return;
    let mounted = true;
    const refresh = () => void api('GET', `/chat/threads/${active.threadId}/messages?limit=30`).then(data => { if (mounted) setMessages(data.messages); }).catch(error => { if (mounted) setNote(error.message); });
    refresh();
    const timer = window.setInterval(refresh, 5000);
    return () => { mounted = false; window.clearInterval(timer); };
  }, [active]);

  async function open(contact: Contact) {
    setBusy(true);
    setNote('');
    try {
      const { id } = await api('POST', '/chat/threads', { participantId: contact.id });
      setMessages([]);
      setDraft('');
      setActive({ contact, threadId: id });
    } catch (error) { setNote(error instanceof Error ? error.message : 'Conversation unavailable.'); }
    finally { setBusy(false); }
  }

  return <section className="card">
    <h3>Care Contacts</h3>
    {note && <p role="alert">{note}</p>}
    {!contacts.length && <p>Assigned patients and nurses appear here.</p>}
    {!!contacts.length && <label className="form-group">Patient or nurse<select className="form-input" disabled={busy} value={active?.contact.id ?? ''} onChange={event => {
      const contact = contacts.find(person => person.id === event.target.value);
      if (contact) void open(contact);
      else { setActive(null); setDraft(''); }
    }}><option value="">Choose a care contact</option>{contacts.map(contact => <option key={contact.id} value={contact.id}>{contact.fullName} · {contact.role === 'NURSE' ? 'Nurse' : 'Patient'}</option>)}</select></label>}
    {active && <>
      {active.contact.phone && <a className="btn btn-ghost" href={`tel:${active.contact.phone.replace(/[^+\d]/g, '')}`}>Call {active.contact.fullName}</a>}
      <div style={{ maxHeight: 260, overflowY: 'auto', marginBlock: 12 }} aria-label="Conversation">
        {messages.length ? [...messages].sort((a, b) => a.sentAt.localeCompare(b.sentAt)).map(message => <div key={message.id} className="form-group">
          <strong>{message.sender.fullName}</strong> <small>{new Date(message.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>
          <p style={{ overflowWrap: 'anywhere' }}>{message.contentType === 'TEXT' ? message.contentUrlOrText : 'Attachment · open Healix Messages on mobile'}</p>
        </div>) : <p>No messages yet.</p>}
      </div>
      <form onSubmit={async event => {
        event.preventDefault();
        if (!draft.trim() || busy) return;
        setBusy(true);
        setNote('');
        try {
          const message = await api('POST', `/chat/threads/${active.threadId}/messages`, { contentType: 'TEXT', contentUrlOrText: draft.trim() });
          setMessages(previous => previous.some(item => item.id === message.id) ? previous : [...previous, message]);
          setDraft('');
        } catch (error) { setNote(error instanceof Error ? error.message : 'Message could not be sent.'); }
        finally { setBusy(false); }
      }}>
        <label className="form-group">Message<textarea className="form-input" maxLength={4000} value={draft} onChange={event => setDraft(event.target.value)} /></label>
        <button className="btn btn-primary" disabled={busy || !draft.trim()}>Send Message</button>
      </form>
    </>}
  </section>;
}
