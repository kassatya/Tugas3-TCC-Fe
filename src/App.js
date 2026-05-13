import React, { useState, useEffect, useCallback } from 'react';
import './App.css';

// ── CONFIG ─────────────────────────────────────────────────────────────────
// Ganti URL ini dengan URL backend yang sudah di-deploy ke GCP
const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:8080';
const API_URL = `${API_BASE}/api/notes`;

// ── HELPERS ────────────────────────────────────────────────────────────────
const formatDate = (ts) => {
  if (!ts) return '';
  return new Date(ts).toLocaleDateString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
};

const truncate = (str, n) => str?.length > n ? str.slice(0, n) + '…' : str;

// ── TOAST ──────────────────────────────────────────────────────────────────
function Toast({ toasts }) {
  return (
    <div className="toast-container">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast--${t.type}`}>
          <span className="toast-icon">{t.type === 'success' ? '✓' : t.type === 'error' ? '✕' : 'ℹ'}</span>
          {t.message}
        </div>
      ))}
    </div>
  );
}

// ── SKELETON ───────────────────────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div className="note-card note-card--skeleton">
      <div className="skeleton-title" />
      <div className="skeleton-line" />
      <div className="skeleton-line skeleton-line--short" />
      <div className="skeleton-footer" />
    </div>
  );
}

// ── MODAL ──────────────────────────────────────────────────────────────────
function Modal({ isOpen, onClose, onConfirm, title, message }) {
  if (!isOpen) return null;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-icon">⚠</span>
          <h3>{title}</h3>
        </div>
        <p className="modal-message">{message}</p>
        <div className="modal-actions">
          <button className="btn btn--ghost" onClick={onClose}>Batal</button>
          <button className="btn btn--danger" onClick={onConfirm}>Hapus</button>
        </div>
      </div>
    </div>
  );
}

// ── NOTE CARD ──────────────────────────────────────────────────────────────
function NoteCard({ note, onEdit, onDelete }) {
  const colors = ['card--amber', 'card--teal', 'card--rose', 'card--violet', 'card--sky'];
  const colorClass = colors[note.id % colors.length];

  return (
    <div className={`note-card ${colorClass}`}>
      <div className="note-card__accent" />
      <div className="note-card__body">
        <h3 className="note-card__title">{note.judul}</h3>
        <p className="note-card__content">{truncate(note.isi, 120)}</p>
      </div>
      <div className="note-card__footer">
        <span className="note-card__date">{formatDate(note.tanggal_dibuat)}</span>
        <div className="note-card__actions">
          <button className="icon-btn icon-btn--edit" onClick={() => onEdit(note)} title="Edit">✎</button>
          <button className="icon-btn icon-btn--delete" onClick={() => onDelete(note)} title="Hapus">✕</button>
        </div>
      </div>
    </div>
  );
}

// ── FORM ───────────────────────────────────────────────────────────────────
function NoteForm({ editNote, onSave, onCancel, loading }) {
  const [judul, setJudul] = useState('');
  const [isi, setIsi] = useState('');

  useEffect(() => {
    if (editNote) {
      setJudul(editNote.judul || '');
      setIsi(editNote.isi || '');
    } else {
      setJudul('');
      setIsi('');
    }
  }, [editNote]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!judul.trim() || !isi.trim()) return;
    onSave({ judul: judul.trim(), isi: isi.trim() });
  };

  return (
    <div className="form-panel">
      <div className="form-panel__header">
        <span className="form-panel__badge">{editNote ? 'EDIT' : 'BARU'}</span>
        <h2>{editNote ? 'Edit Catatan' : 'Catatan Baru'}</h2>
      </div>
      <form onSubmit={handleSubmit} className="note-form">
        <div className="form-group">
          <label htmlFor="judul">Judul</label>
          <input
            id="judul"
            type="text"
            value={judul}
            onChange={e => setJudul(e.target.value)}
            placeholder="Masukkan judul catatan..."
            maxLength={255}
            required
          />
          <span className="char-count">{judul.length}/255</span>
        </div>
        <div className="form-group">
          <label htmlFor="isi">Isi Catatan</label>
          <textarea
            id="isi"
            value={isi}
            onChange={e => setIsi(e.target.value)}
            placeholder="Tulis catatan kamu di sini..."
            rows={6}
            required
          />
        </div>
        <div className="form-actions">
          {editNote && (
            <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={loading}>
              Batal
            </button>
          )}
          <button type="submit" className="btn btn--primary" disabled={loading || !judul.trim() || !isi.trim()}>
            {loading ? <span className="spinner" /> : (editNote ? 'Simpan Perubahan' : 'Tambah Catatan')}
          </button>
        </div>
      </form>
    </div>
  );
}

// ── APP ────────────────────────────────────────────────────────────────────
export default function App() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editNote, setEditNote] = useState(null);
  const [search, setSearch] = useState('');
  const [toasts, setToasts] = useState([]);
  const [deleteModal, setDeleteModal] = useState({ open: false, note: null });

  const addToast = useCallback((message, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500);
  }, []);

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(API_URL);
      const json = await res.json();
      if (json.success) setNotes(json.data);
      else throw new Error(json.message);
    } catch (err) {
      addToast('Gagal memuat catatan: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => { fetchNotes(); }, [fetchNotes]);

  const handleSave = async ({ judul, isi }) => {
    setSaving(true);
    try {
      const url = editNote ? `${API_URL}/${editNote.id}` : API_URL;
      const method = editNote ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ judul, isi })
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      addToast(editNote ? 'Catatan berhasil diperbarui!' : 'Catatan berhasil ditambahkan!', 'success');
      setEditNote(null);
      await fetchNotes();
    } catch (err) {
      addToast('Gagal menyimpan: ' + err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const note = deleteModal.note;
    setDeleteModal({ open: false, note: null });
    try {
      const res = await fetch(`${API_URL}/${note.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      addToast('Catatan berhasil dihapus!', 'success');
      await fetchNotes();
    } catch (err) {
      addToast('Gagal menghapus: ' + err.message, 'error');
    }
  };

  const filtered = notes.filter(n =>
    n.judul?.toLowerCase().includes(search.toLowerCase()) ||
    n.isi?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="app">
      {/* BG decoration */}
      <div className="bg-grid" />
      <div className="bg-blob bg-blob--1" />
      <div className="bg-blob bg-blob--2" />

      {/* Header */}
      <header className="app-header">
        <div className="header-inner">
          <div className="logo">
            <span className="logo-mark">✦</span>
            <span className="logo-text">NotesApp</span>
            <span className="logo-tag">Cloud</span>
          </div>
          <div className="header-meta">
            <span className="meta-badge">{notes.length} catatan</span>
          </div>
        </div>
      </header>

      {/* Main layout */}
      <main className="app-main">
        {/* Sidebar: Form */}
        <aside className="sidebar">
          <NoteForm
            editNote={editNote}
            onSave={handleSave}
            onCancel={() => setEditNote(null)}
            loading={saving}
          />
          <div className="api-info">
            <span className="api-info__label">API</span>
            <span className="api-info__url">{API_BASE}</span>
          </div>
        </aside>

        {/* Content: Notes list */}
        <section className="content">
          {/* Search */}
          <div className="search-bar">
            <span className="search-icon">⌕</span>
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Cari catatan..."
            />
            {search && (
              <button className="search-clear" onClick={() => setSearch('')}>✕</button>
            )}
          </div>

          {/* Notes grid */}
          <div className="notes-grid">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
            ) : filtered.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">✦</div>
                <p>{search ? 'Tidak ada catatan yang cocok.' : 'Belum ada catatan. Buat yang pertama!'}</p>
              </div>
            ) : (
              filtered.map(note => (
                <NoteCard
                  key={note.id}
                  note={note}
                  onEdit={setEditNote}
                  onDelete={(n) => setDeleteModal({ open: true, note: n })}
                />
              ))
            )}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="app-footer">
        <p>Rona Kassatya H. · 123230189 · Tugas 3 Cloud Computing · UPN Veteran Yogyakarta 2026</p>
      </footer>

      {/* Modals & toasts */}
      <Modal
        isOpen={deleteModal.open}
        onClose={() => setDeleteModal({ open: false, note: null })}
        onConfirm={handleDelete}
        title="Hapus Catatan"
        message={`Apakah kamu yakin ingin menghapus "${deleteModal.note?.judul}"? Tindakan ini tidak dapat dibatalkan.`}
      />
      <Toast toasts={toasts} />
    </div>
  );
}
