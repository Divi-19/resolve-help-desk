import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const paths = {
  logo: 'M3 4h18v13h-7l-3 3-3-3H3z M7 9h10 M7 13h6',
  grid: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
  plus: 'M12 5v14 M5 12h14',
  book: 'M4 4h7a2 2 0 0 1 2 2v14a3 3 0 0 0-3-3H4z M13 6a2 2 0 0 1 2-2h5v13h-4a3 3 0 0 0-3 3',
  search: 'M16 16l4 4 M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  inbox: 'M4 5h16l2 10v4H2v-4z M2 15h6l2 2h4l2-2h6',
  circle: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 7v5l3 2',
  check: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M8 12l3 3 5-6',
};

function Icon({ name, size = 19 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

const statuses = { OPEN: 'Open', IN_PROGRESS: 'In progress', RESOLVED: 'Resolved' };
const priorities = { HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };
const date = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const timestamp = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const pageSize = 5;

async function api(path = '', options = {}) {
  const response = await fetch('/api/tickets' + path, {
    ...options,
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    throw new Error(problem?.detail || 'Could not complete the request. Please try again.');
  }
  return response.json();
}

function useRoute() {
  const [route, setRoute] = useState(window.location.hash);
  useEffect(() => {
    const onChange = () => {
      setRoute(window.location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

function App() {
  const route = useRoute();
  const ticketId = route.match(/^#\/tickets\/(\d+)$/)?.[1];
  const creating = route === '#/new';
  const dashboard = !ticketId && !creating;

  return <div className="shell">
    <aside className="sidebar">
      <a className="brand" href="#/" aria-label="Resolve home">
        <span className="brand-icon"><Icon name="logo" size={24} /></span>
        <span><strong>Resolve</strong><small>Help Desk</small></span>
      </a>
      <nav aria-label="Main navigation">
        <a href="#/" className={dashboard ? 'active' : ''} aria-current={dashboard ? 'page' : undefined}>
          <Icon name="grid" /> <span>Tickets</span>
        </a>
        <a href="#/new" className={creating ? 'active' : ''} aria-current={creating ? 'page' : undefined}>
          <Icon name="plus" /> <span>New ticket</span>
        </a>
      </nav>
      <a className="docs" href="/docs" target="_blank" rel="noreferrer"><Icon name="book" /> <span>API docs</span></a>
    </aside>
    <main>
      <div className="topbar"><span>Support workspace</span><span className="workspace-avatar" aria-hidden="true">R</span></div>
      <div className="content">
        {dashboard && <Dashboard />}
        {creating && <CreateTicket />}
        {ticketId && <TicketDetails key={ticketId} id={ticketId} />}
      </div>
    </main>
  </div>;
}

const stats = [
  { key: 'total', label: 'All tickets', icon: 'inbox' },
  { key: 'open', label: 'Open', icon: 'circle', status: 'OPEN' },
  { key: 'inProgress', label: 'In progress', icon: 'clock', status: 'IN_PROGRESS' },
  { key: 'resolved', label: 'Resolved', icon: 'check', status: 'RESOLVED' },
];

function Dashboard() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [page, setPage] = useState(0);
  const [counts, setCounts] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api('/counts', { signal: controller.signal }).then(setCounts).catch(() => {});
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ q: search.trim(), page, size: pageSize });
    if (status) query.set('status', status);
    if (priority) query.set('priority', priority);
    const timer = setTimeout(async () => {
      try {
        setResult(await api('?' + query, { signal: controller.signal }));
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, search ? 220 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [search, status, priority, page, attempt]);

  function update(setter, value, resetPage = true) {
    setLoading(true);
    setError('');
    if (resetPage) setPage(0);
    setter(value);
  }

  function selectStatus(value) {
    if (value !== status) update(setStatus, value);
  }

  const total = result?.total ?? 0;
  const first = page * pageSize + 1;
  return <>
    <header className="page-heading">
      <div><h1>Tickets</h1><p>Track and manage incoming support requests.</p></div>
      <a className="primary" href="#/new"><Icon name="plus" /> New ticket</a>
    </header>
    <section className="stats" aria-label="Ticket counts">
      {stats.map(stat => <button key={stat.key} className={'stat ' + stat.key}
        aria-pressed={status === (stat.status ?? '')} onClick={() => selectStatus(stat.status ?? '')}>
        <span className="stat-icon"><Icon name={stat.icon} /></span>
        <span className="stat-label">{stat.label}</span>
        <strong>{counts?.[stat.key] ?? '–'}</strong>
      </button>)}
    </section>
    <section className="card queue" aria-labelledby="queue-heading" aria-busy={loading}>
      <div className="queue-heading"><h2 id="queue-heading">Ticket queue</h2><span>{loading ? 'Loading…' : total + ' ' + (total === 1 ? 'ticket' : 'tickets')}</span></div>
      <div className="filters">
        <label className="search"><Icon name="search" /><input aria-label="Search by subject" placeholder="Search by subject…"
          maxLength={140} value={search} onChange={event => update(setSearch, event.target.value)} /></label>
        <Select label="Status" value={status} choices={statuses} all="All statuses" onChange={selectStatus} />
        <Select label="Priority" value={priority} choices={priorities} all="All priorities" onChange={value => update(setPriority, value)} />
      </div>
      {error ? <div className="empty" role="alert"><p>{error}</p><button className="secondary" onClick={() => update(setAttempt, attempt + 1)}>Retry</button></div>
        : loading && !result ? <div className="empty" role="status">Loading tickets…</div>
        : !total ? <div className="empty" role="status">No tickets match your filters.</div>
        : <>
          <div className="table-scroll"><table>
            <thead><tr><th>Ticket</th><th>Requester</th><th>Status</th><th>Priority</th><th>Created</th></tr></thead>
            <tbody>{result.items.map(ticket => <tr key={ticket.id}>
              <td><a className="ticket-link" href={'#/tickets/' + ticket.id}>{ticket.subject}</a><small>#{ticket.id}</small></td>
              <td><span className="requester"><Avatar name={ticket.requester} />{ticket.requester}</span></td>
              <td><Badge value={ticket.status} /></td><td><Badge value={ticket.priority} /></td>
              <td><time dateTime={ticket.createdAt}>{date.format(new Date(ticket.createdAt))}</time></td>
            </tr>)}</tbody>
          </table></div>
          <div className="pager">
            <span>Showing {first}–{Math.min(first + pageSize - 1, total)} of {total}</span>
            <div><button className="secondary" disabled={loading || page === 0} onClick={() => update(setPage, page - 1, false)}>Previous</button>
              <button className="secondary" disabled={loading || first + pageSize > total} onClick={() => update(setPage, page + 1, false)}>Next</button></div>
          </div>
        </>}
    </section>
  </>;
}

function Select({ label, value, choices, all, onChange, disabled }) {
  return <select aria-label={label} value={value} disabled={disabled} onChange={event => onChange(event.target.value)}>
    {all && <option value="">{all}</option>}
    {Object.entries(choices).map(([key, title]) => <option value={key} key={key}>{title}</option>)}
  </select>;
}

function Avatar({ name }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('');
  const shade = name.charCodeAt(0) % 4;
  return <span className={'avatar tone-' + shade} aria-hidden="true">{initials}</span>;
}

function Badge({ value }) {
  return <span className={'badge ' + value.toLowerCase()}>{statuses[value] ?? priorities[value]}</span>;
}

function CreateTicket() {
  const [priority, setPriority] = useState('MEDIUM');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const ticket = await api('', { method: 'POST', body: JSON.stringify({ ...fields, priority }) });
      window.location.hash = '/tickets/' + ticket.id;
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  return <>
    <a className="back" href="#/">All tickets</a>
    <header className="page-heading"><div><h1>New ticket</h1><p>Tell the support team what you need help with.</p></div></header>
    <form className="card form-card" onSubmit={submit}>
      <div className="form-columns">
        <label>Name<input name="requester" required maxLength={100} autoComplete="name" /></label>
        <label>Email<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>
      </div>
      <label>Subject<input name="subject" required maxLength={140} /></label>
      <label>Description<textarea name="description" required maxLength={4000} rows={6} /></label>
      <label>Priority<Select label="Priority" value={priority} choices={priorities} onChange={setPriority} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="form-actions"><a className="secondary" href="#/">Cancel</a><button className="primary" disabled={busy}>{busy ? 'Submitting…' : 'Submit ticket'}</button></div>
    </form>
  </>;
}

function TicketDetails({ id }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    api('/' + id, { signal: controller.signal }).then(setDetail).catch(failure => {
      if (!controller.signal.aborted) setError(failure.message);
    });
    return () => controller.abort();
  }, [id]);

  async function changeStatus(status) {
    setSaving('status');
    setError('');
    try {
      const ticket = await api('/' + id + '/status', { method: 'PATCH', body: JSON.stringify({ status }) });
      setDetail(current => ({ ...current, ticket }));
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving('');
    }
  }

  async function reply(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving('comment');
    setError('');
    try {
      const comment = await api('/' + id + '/comments', {
        method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      setDetail(current => ({ ...current, comments: [...current.comments, comment] }));
      form.reset();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving('');
    }
  }

  return <>
    <a className="back" href="#/">All tickets</a>
    {!detail ? <div className="card empty" role={error ? 'alert' : 'status'}>{error || 'Loading ticket…'}</div> : <>
      <header className="page-heading"><div><p className="ticket-number">Ticket #{id}</p><h1>{detail.ticket.subject}</h1></div></header>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="detail-grid">
        <section className="card form-card">
          <h2>Conversation</h2>
          <article className="message">
            <Avatar name={detail.ticket.requester} /><div><strong>{detail.ticket.requester}</strong>
              <time dateTime={detail.ticket.createdAt}>{timestamp.format(new Date(detail.ticket.createdAt))}</time>
              <p>{detail.ticket.description}</p></div>
          </article>
          {detail.comments.map(comment => <article className="message" key={comment.id}>
            <Avatar name={comment.author} /><div><strong>{comment.author}</strong>
              <time dateTime={comment.createdAt}>{timestamp.format(new Date(comment.createdAt))}</time>
              <p>{comment.body}</p></div>
          </article>)}
          <form className="reply" onSubmit={reply}>
            <label>Your name<input name="author" required maxLength={100} /></label>
            <label>Reply<textarea name="body" rows={4} required maxLength={2000} /></label>
            <button className="primary" disabled={Boolean(saving)}>{saving === 'comment' ? 'Adding…' : 'Add reply'}</button>
          </form>
        </section>
        <section className="card form-card attributes">
          <h2>Ticket details</h2>
          <label>Status<Select label="Status" value={detail.ticket.status} choices={statuses} onChange={changeStatus} disabled={Boolean(saving)} /></label>
          <div><strong>Priority</strong><Badge value={detail.ticket.priority} /></div>
          <div><strong>Requester</strong><span>{detail.ticket.requester}</span><span className="muted">{detail.ticket.email}</span></div>
        </section>
      </div>
    </>}
  </>;
}

createRoot(document.getElementById('root')).render(<App />);
