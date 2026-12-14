'use client';

import { useEffect, useRef, useState } from 'react';
import { money, formatDate, formatDay, allocationSegments, defaultTransferPair } from '../lib/presentation.js';

async function post(action, body) {
  const response = await fetch('/api/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error || 'Operacja nie powiodła się. Spróbuj ponownie.');
  return result;
}

function Brand() {
  return <div className="brand"><span className="brand-symbol" aria-hidden="true"><i /><i /><i /></span><span>brzeg<span className="brand-bank"> bank</span></span></div>;
}

export function Login({ demoEmail, demoPassword }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function login(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await post('login', { email, password });
      window.location.reload();
    } catch (problem) {
      setError(problem.message);
      setBusy(false);
    }
  }

  return <main className="login-layout">
    <section className="login-brand">
      <Brand />
      <div className="login-intro">
        <p className="eyebrow">Brzeg Bank · Demo</p>
        <h1>Bankowość<br />do przetestowania.</h1>
        <p>Sprawdź salda, przelej środki między własnymi rachunkami i porozmawiaj z asystentem.</p>
      </div>
      <div className="login-art" aria-hidden="true"><span /><span /><span /><span /></div>
    </section>
    <section className="login-content">
      <div className="login-form-wrap">
        <h2>Zaloguj się</h2>
        <p className="muted">Użyj danych konta demonstracyjnego.</p>
        <form onSubmit={login} className="form-stack">
          <label>E-mail<input autoComplete="username" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>Hasło<input autoComplete="current-password" type="password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="primary" disabled={busy}>{busy ? 'Logowanie…' : 'Zaloguj się'} <span aria-hidden="true">→</span></button>
        </form>
        <button className="demo-fill" type="button" onClick={() => { setEmail(demoEmail); setPassword(demoPassword); setError(''); }}>Uzupełnij danymi demo</button>
      </div>
    </section>
  </main>;
}

const SYMBOLS = { daily: '▤', savings: '◈', investment: '↗' };

function AccountCard({ account }) {
  return <article className={'account-card account-' + account.kind}>
    <div className="account-top"><span className="account-symbol" aria-hidden="true">{SYMBOLS[account.kind]}</span><span className="account-number">•••• {account.lastDigits}</span></div>
    <div><h3>{account.name}</h3><div className="account-value">{money(account.balance)}</div>
      {account.kind === 'investment' && <p className="account-rate">{account.rate}% rocznie · Tryb demonstracyjny<br />Odsetki naliczane codziennie od salda z końca poprzedniej doby.{account.limitReached && <><br />Osiągnięto maksymalne saldo konta – odsetki nie są naliczane.</>}</p>}
    </div>
  </article>;
}

function History({ transfers }) {
  return <section id="historia" className="history panel" aria-labelledby="history-heading">
    <div className="panel-heading"><h2 id="history-heading">Ostatnie operacje</h2><span className="muted">Przelewy własne i odsetki</span></div>
    {transfers.length === 0 && <p className="muted empty">Brak operacji do wyświetlenia.</p>}
    <ul className="history-list">
      {transfers.map((transfer) => <li key={transfer.id}>
        <span className="history-icon" aria-hidden="true">{transfer.type === 'interest' ? '%' : '⇄'}</span>
        <div className="history-details"><strong>{transfer.title}</strong><span>{transfer.source} → {transfer.destination}</span></div>
        <div className="history-value"><strong>{transfer.type === 'interest' ? '+' : ''}{money(transfer.amount)}</strong>{transfer.type === 'interest' ? <time dateTime={transfer.day}>za dobę {formatDay(transfer.day)}</time> : <time dateTime={transfer.createdAt}>{formatDate(transfer.createdAt)}</time>}</div>
      </li>)}
    </ul>
  </section>;
}

export function Dashboard({ name, initialData }) {
  const [data, setData] = useState(initialData);
  const [transferOpen, setTransferOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [logoutBusy, setLogoutBusy] = useState(false);
  const total = data.accounts.reduce((sum, account) => sum + account.balance, 0);
  const segments = allocationSegments(data.accounts);
  const hasInvestment = data.accounts.some((account) => account.kind === 'investment');
  const [openBusy, setOpenBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function openInvestment() {
    setOpenBusy(true);
    try {
      setData(await post('accounts', {}));
      setNotice('Konto inwestycyjne zostało otwarte.');
      setConfirmOpen(false);
    } catch (error) {
      setNotice(error.message);
    }
    setOpenBusy(false);
  }

  async function logout() {
    setLogoutBusy(true);
    try {
      await post('logout', {});
      window.location.reload();
    } catch (error) {
      setNotice(error.message);
      setLogoutBusy(false);
    }
  }

  return <div className="shell">
    <aside className="sidebar">
      <Brand />
      <nav aria-label="Bankowość">
        <a href="#podsumowanie"><span aria-hidden="true">◫</span> Pulpit</a>
        <a href="#rachunki"><span aria-hidden="true">▤</span> Rachunki</a>
        <a href="#historia"><span aria-hidden="true">◷</span> Historia</a>
      </nav>
      <button className="sidebar-chat" onClick={() => setChatOpen(true)}><span aria-hidden="true">✦</span> Asystent</button>
      <div className="sidebar-footer"><span className="demo-dot" /> Tryb demonstracyjny</div>
    </aside>
    <div className="workspace">
      <header className="topbar"><span className="topbar-title">Bankowość osobista</span><div className="profile"><span className="avatar" aria-hidden="true">{name[0]}</span><span className="profile-name">{name}</span><button className="quiet" disabled={logoutBusy} onClick={logout}>{logoutBusy ? 'Wylogowywanie…' : 'Wyloguj'}</button></div></header>
      <main className="dashboard" id="podsumowanie">
        <div className="page-heading"><div><p className="eyebrow">Pulpit</p><h1>Dzień dobry, {name}</h1></div><button className="primary new-transfer" onClick={() => setTransferOpen(true)}><span aria-hidden="true">⇄</span> Nowy przelew</button></div>
        <div className="notice" role="status">{notice}</div>
        <section className="balance panel" aria-labelledby="balance-heading">
          <div className="balance-main"><h2 id="balance-heading">Łączne saldo</h2><div className="balance-value">{money(total)}</div><p className="muted">Środki na {data.accounts.length} rachunkach</p></div>
          <div className="balance-allocation">
            <h3>Podział środków</h3>
            <div className="allocation-bar" aria-hidden="true">{segments.map((segment) => <span key={segment.id} className={'segment-' + segment.kind} style={{ width: segment.percent + '%' }} />)}</div>
            <div className="allocation-labels">{segments.map((segment) => <span key={segment.id}><i className={'segment-' + segment.kind} /> {segment.label}</span>)}</div>
          </div>
        </section>
        <section id="rachunki" className="accounts" aria-labelledby="accounts-heading">
          <div className="section-heading"><h2 id="accounts-heading">Twoje rachunki</h2></div>
          <div className="account-grid">{data.accounts.map((account) => <AccountCard key={account.id} account={account} />)}</div>
          {!hasInvestment && <div className="open-investment panel">
            <div><strong>Konto inwestycyjne</strong><p className="muted">5% rocznie, odsetki naliczane codziennie · Tryb demonstracyjny</p></div>
            {confirmOpen
              ? <div className="dialog-actions"><button className="secondary" disabled={openBusy} onClick={() => setConfirmOpen(false)}>Anuluj</button><button className="primary" disabled={openBusy} onClick={openInvestment}>{openBusy ? 'Otwieranie…' : 'Potwierdź otwarcie'}</button></div>
              : <button className="primary" onClick={() => setConfirmOpen(true)}>Otwórz konto inwestycyjne</button>}
          </div>}
        </section>
        <History transfers={data.transfers} />
      </main>
    </div>
    {transferOpen && <TransferDialog accounts={data.accounts} onClose={() => setTransferOpen(false)} onSuccess={(updated) => {
      setData(updated);
      setNotice('Przelew wykonany. Salda zostały zaktualizowane.');
      setTransferOpen(false);
    }} />}
    {!chatOpen && <button className="chat-launch" onClick={() => setChatOpen(true)} aria-label="Otwórz asystenta"><span aria-hidden="true">✦</span> Asystent Brzeg</button>}
    {chatOpen && <ChatPanel onClose={() => setChatOpen(false)} />}
  </div>;
}

function TransferDialog({ accounts, onClose, onSuccess }) {
  const dialog = useRef(null);
  const defaults = defaultTransferPair(accounts);
  const [sourceId, setSource] = useState(defaults.sourceId);
  const [destinationId, setDestination] = useState(defaults.destinationId);
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const source = accounts.find((account) => account.id === sourceId);
  const destination = accounts.find((account) => account.id === destinationId);

  useEffect(() => { dialog.current?.showModal(); }, []);

  function review(event) {
    event.preventDefault();
    setError('');
    const cents = Math.round(Number(amount.replace(',', '.')) * 100);
    if (!Number.isSafeInteger(cents) || cents <= 0) { setError('Podaj kwotę większą od zera.'); return; }
    if (sourceId === destinationId) { setError('Wybierz dwa różne rachunki.'); return; }
    if (cents > source.balance) { setError('Brak wystarczających środków na rachunku.'); return; }
    setPending({ sourceId, destinationId, amount, title, requestId: crypto.randomUUID(), cents });
  }

  async function confirm(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      onSuccess(await post('transfers', pending));
    } catch (problem) {
      setError(problem.message);
      setBusy(false);
    }
  }

  return <dialog ref={dialog} className="transfer-dialog" onClose={onClose} onCancel={(event) => { if (busy) event.preventDefault(); }} aria-labelledby="transfer-heading">
    <div className="dialog-heading"><div><p className="eyebrow">Przelew własny</p><h2 id="transfer-heading">{pending ? 'Sprawdź i potwierdź' : 'Nowy przelew'}</h2></div><button className="icon-button" disabled={busy} aria-label="Zamknij formularz" onClick={() => dialog.current.close()}>×</button></div>
    {pending ? <form className="form-stack" onSubmit={confirm}>
      <dl className="transfer-summary"><div><dt>Z rachunku</dt><dd>{source.name}</dd></div><div><dt>Na rachunek</dt><dd>{destination.name}</dd></div><div><dt>Tytuł</dt><dd>{title.trim() || 'Przelew własny'}</dd></div><div><dt>Kwota</dt><dd>{money(pending.cents)}</dd></div></dl>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="secondary" disabled={busy} onClick={() => { setPending(null); setError(''); }}>Wróć</button><button type="submit" className="primary" disabled={busy}>{busy ? 'Wysyłanie…' : 'Potwierdź przelew'}</button></div>
    </form> : <form className="form-stack" onSubmit={review}>
      <label>Z rachunku<select value={sourceId} onChange={(event) => { const next = event.target.value; if (next === destinationId) setDestination(sourceId); setSource(next); }}>{accounts.map((account) => <option value={account.id} key={account.id}>{account.name} · {account.lastDigits}</option>)}</select></label>
      <p className="available muted">Dostępne środki: {money(source.balance)}</p>
      <label>Na rachunek<select value={destinationId} onChange={(event) => { const next = event.target.value; if (next === sourceId) setSource(destinationId); setDestination(next); }}>{accounts.map((account) => <option value={account.id} key={account.id}>{account.name} · {account.lastDigits}</option>)}</select></label>
      <label>Kwota w PLN<input inputMode="decimal" pattern="[0-9]{1,7}([.,][0-9]{1,2})?" title="Na przykład 125,50" placeholder="0,00" required value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
      <label>Tytuł <span className="muted">(opcjonalnie)</span><input maxLength={100} placeholder="Przelew własny" value={title} onChange={(event) => setTitle(event.target.value)} /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="submit" className="primary">Sprawdź przelew <span aria-hidden="true">→</span></button></div>
    </form>}
  </dialog>;
}

const suggestions = ['Jakie mam saldo?', 'Ostatni przelew', 'Jak przelać środki?'];

function ChatPanel({ onClose }) {
  const [messages, setMessages] = useState([{ role: 'assistant', text: 'Cześć! Zapytaj mnie o saldo, ostatni przelew lub przelew między własnymi rachunkami.' }]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const history = useRef(null);

  useEffect(() => { if (history.current) history.current.scrollTop = history.current.scrollHeight; }, [messages, busy]);

  async function send(text) {
    const message = text.trim();
    if (!message || busy) return;
    setMessages((items) => [...items, { role: 'user', text: message }]);
    setInput('');
    setBusy(true);
    try {
      const result = await post('chat', { message });
      setMessages((items) => [...items, { role: 'assistant', text: result.answer }]);
    } catch (error) {
      setMessages((items) => [...items, { role: 'assistant', text: error.message }]);
    } finally {
      setBusy(false);
    }
  }

  return <aside className="chat-panel" aria-label="Asystent Brzeg" onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}>
    <div className="chat-header"><span className="chat-mark" aria-hidden="true">✦</span><div><h2>Asystent Brzeg</h2><span>Tryb lokalny</span></div><button className="icon-button" aria-label="Zamknij asystenta" onClick={onClose}>×</button></div>
    <div className="messages" role="log" ref={history}>
      {messages.map((message, index) => <div key={index} className={'message ' + message.role}>{message.text}</div>)}
      {busy && <span className="muted">Sprawdzam…</span>}
    </div>
    <div className="suggestions">{suggestions.map((text) => <button key={text} disabled={busy} onClick={() => send(text)}>{text}</button>)}</div>
    <form className="chat-form" onSubmit={(event) => { event.preventDefault(); send(input); }}>
      <input aria-label="Wiadomość" placeholder="Napisz wiadomość…" maxLength={500} value={input} onChange={(event) => setInput(event.target.value)} />
      <button className="primary" aria-label="Wyślij wiadomość" disabled={busy || !input.trim()}>↑</button>
    </form>
  </aside>;
}
