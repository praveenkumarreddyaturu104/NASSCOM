import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, MapPin, Monitor, Layers } from 'lucide-react';
import theatreService from '../services/theatreService';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import Input from '../components/Input';
import Select from '../components/Select';
import Loader from '../components/Loader';

const DEFAULT_ROWS = [
  { label: 'A', seatCount: 10, category: 'standard' },
  { label: 'B', seatCount: 10, category: 'standard' },
  { label: 'C', seatCount: 10, category: 'premium' },
  { label: 'D', seatCount: 8, category: 'recliner' }
];

const AdminTheatres = () => {
  const [theatres, setTheatres] = useState([]);
  const [loading, setLoading] = useState(true);

  // Theatre create/edit modal
  const [theatreModal, setTheatreModal] = useState(false);
  const [editingTheatre, setEditingTheatre] = useState(null);
  const [theatreForm, setTheatreForm] = useState({
    name: '',
    city: '',
    address: '',
    amenities: ''
  });
  const [savingTheatre, setSavingTheatre] = useState(false);

  // Screen editor modal
  const [screenModal, setScreenModal] = useState(false);
  const [screenParentTheatre, setScreenParentTheatre] = useState(null);
  const [editingScreen, setEditingScreen] = useState(null);
  const [screenName, setScreenName] = useState('');
  const [aisleAfterText, setAisleAfterText] = useState('4, 8');
  const [rows, setRows] = useState(DEFAULT_ROWS);
  const [savingScreen, setSavingScreen] = useState(false);

  const [deleteDialog, setDeleteDialog] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadTheatres = useCallback(async () => {
    setLoading(true);
    try {
      const res = await theatreService.getTheatres({ limit: 100 });
      setTheatres(res.data || []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load theatres');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTheatres();
  }, [loadTheatres]);

  const openCreateTheatre = () => {
    setEditingTheatre(null);
    setTheatreForm({ name: '', city: '', address: '', amenities: 'Dolby Atmos, Recliner Lounge' });
    setTheatreModal(true);
  };

  const openEditTheatre = (t) => {
    setEditingTheatre(t);
    setTheatreForm({
      name: t.name,
      city: t.city,
      address: t.address,
      amenities: (t.amenities || []).join(', ')
    });
    setTheatreModal(true);
  };

  const handleSaveTheatre = async (e) => {
    e.preventDefault();
    setSavingTheatre(true);
    try {
      const payload = {
        name: theatreForm.name,
        city: theatreForm.city,
        address: theatreForm.address,
        amenities: theatreForm.amenities
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean)
      };

      if (editingTheatre) {
        await theatreService.updateTheatre(editingTheatre._id, payload);
        toast.success('Theatre updated');
      } else {
        await theatreService.createTheatre({
          ...payload,
          screens: [{ name: 'Screen 1', rows: DEFAULT_ROWS, aisleAfter: [5] }]
        });
        toast.success('Theatre created with default Screen 1');
      }
      setTheatreModal(false);
      loadTheatres();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save theatre');
    } finally {
      setSavingTheatre(false);
    }
  };

  const openAddScreen = (theatre) => {
    setScreenParentTheatre(theatre);
    setEditingScreen(null);
    setScreenName(`Screen ${(theatre.screens?.length || 0) + 1}`);
    setRows(DEFAULT_ROWS);
    setAisleAfterText('4, 8');
    setScreenModal(true);
  };

  const openEditScreen = (theatre, screen) => {
    setScreenParentTheatre(theatre);
    setEditingScreen(screen);
    setScreenName(screen.name);
    setRows(
      (screen.rows || []).map((r) => ({
        label: r.label,
        seatCount: r.seatCount,
        category: r.category
      }))
    );
    setAisleAfterText((screen.aisleAfter || []).join(', '));
    setScreenModal(true);
  };

  const handleRowChange = (idx, field, val) => {
    setRows((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              [field]: field === 'seatCount' ? Math.min(30, Math.max(1, Number(val) || 1)) : val
            }
          : row
      )
    );
  };

  const handleAddRow = () => {
    const nextCharCode = 65 + rows.length;
    const nextLabel = String.fromCharCode(Math.min(90, nextCharCode));
    setRows((prev) => [...prev, { label: nextLabel, seatCount: 10, category: 'standard' }]);
  };

  const handleSaveScreen = async (e) => {
    e.preventDefault();
    if (!screenParentTheatre) return;
    setSavingScreen(true);
    try {
      const aisleAfter = aisleAfterText
        .split(',')
        .map((n) => parseInt(n.trim(), 10))
        .filter((n) => !Number.isNaN(n) && n > 0);

      const payload = { name: screenName, rows, aisleAfter };
      if (editingScreen) {
        await theatreService.updateScreen(screenParentTheatre._id, editingScreen._id, payload);
        toast.success('Screen layout updated');
      } else {
        await theatreService.addScreen(screenParentTheatre._id, payload);
        toast.success('Screen added');
      }
      setScreenModal(false);
      loadTheatres();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to save screen');
    } finally {
      setSavingScreen(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteDialog) return;
    setDeleting(true);
    try {
      if (deleteDialog.type === 'theatre') {
        await theatreService.deleteTheatre(deleteDialog.theatre._id);
        toast.success('Theatre deleted');
      } else {
        await theatreService.deleteScreen(deleteDialog.theatre._id, deleteDialog.screen._id);
        toast.success('Screen deleted');
      }
      setDeleteDialog(null);
      loadTheatres();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Delete blocked by active future shows');
    } finally {
      setDeleting(false);
    }
  };

  const previewTotalSeats = rows.reduce((sum, r) => sum + Number(r.seatCount || 0), 0);
  const previewAisles = new Set(
    aisleAfterText
      .split(',')
      .map((n) => parseInt(n.trim(), 10))
      .filter((n) => n > 0)
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight">
              Theatres &amp; Screen Layouts
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Manage cinema locations, amenities, and multi-tier auditorium seat matrices
            </p>
          </div>
          <Button onClick={openCreateTheatre} className="gap-1.5">
            <Plus size={16} /> Add Theatre
          </Button>
        </div>

        {loading ? (
          <div className="py-20">
            <Loader size="lg" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {theatres.map((t) => (
              <Card
                key={t._id}
                title={t.name}
                subtitle={`${t.city} · ${t.address}`}
                className="space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                  <div className="flex flex-wrap gap-1.5">
                    {(t.amenities || []).map((a) => (
                      <Badge key={a} variant="secondary">
                        {a}
                      </Badge>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" onClick={() => openEditTheatre(t)}>
                      <Pencil size={13} />
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => setDeleteDialog({ type: 'theatre', theatre: t })}
                    >
                      <Trash2 size={13} />
                    </Button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <Layers size={13} className="text-primary-400" />
                      Screens ({t.screens?.length || 0})
                    </span>
                    <Button size="sm" variant="secondary" onClick={() => openAddScreen(t)}>
                      <Plus size={13} className="mr-1" /> Add Screen
                    </Button>
                  </div>

                  {(t.screens || []).map((scr) => (
                    <div
                      key={scr._id}
                      className="rounded-xl bg-cinema-950/70 border border-white/10 px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-semibold text-sm text-white flex items-center gap-2">
                          <Monitor size={14} className="text-primary-400" />
                          {scr.name}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {scr.totalSeats} seats · {scr.rows?.length || 0} rows · Aisles after{' '}
                          {scr.aisleAfter?.join(', ') || 'none'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditScreen(t, scr)}
                          className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
                          aria-label={`Edit ${scr.name}`}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteDialog({ type: 'screen', theatre: t, screen: scr })
                          }
                          className="p-1.5 rounded-lg text-red-400 hover:text-red-300 hover:bg-red-500/10"
                          aria-label={`Delete ${scr.name}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Theatre Create/Edit Modal */}
      <Modal
        isOpen={theatreModal}
        onClose={() => !savingTheatre && setTheatreModal(false)}
        title={editingTheatre ? 'Edit Theatre' : 'Create Theatre'}
      >
        <form onSubmit={handleSaveTheatre} className="space-y-4">
          <Input
            label="Theatre Name"
            value={theatreForm.name}
            onChange={(e) => setTheatreForm({ ...theatreForm, name: e.target.value })}
            required
          />
          <Input
            label="City"
            value={theatreForm.city}
            onChange={(e) => setTheatreForm({ ...theatreForm, city: e.target.value })}
            required
          />
          <Input
            label="Full Address"
            value={theatreForm.address}
            onChange={(e) => setTheatreForm({ ...theatreForm, address: e.target.value })}
            required
          />
          <Input
            label="Amenities (comma separated)"
            value={theatreForm.amenities}
            onChange={(e) => setTheatreForm({ ...theatreForm, amenities: e.target.value })}
            placeholder="Dolby Atmos, IMAX Laser, Valet Parking"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setTheatreModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={savingTheatre}>
              {savingTheatre ? 'Saving...' : 'Save Theatre'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Screen Layout Editor Modal with Live Seat Preview */}
      <Modal
        isOpen={screenModal}
        onClose={() => !savingScreen && setScreenModal(false)}
        title={`${editingScreen ? 'Edit' : 'Add'} Screen — ${screenParentTheatre?.name || ''}`}
        size="xl"
      >
        <form onSubmit={handleSaveScreen} className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Screen Name"
              value={screenName}
              onChange={(e) => setScreenName(e.target.value)}
              required
            />
            <Input
              label="Aisle After Column(s) (comma separated)"
              value={aisleAfterText}
              onChange={(e) => setAisleAfterText(e.target.value)}
              placeholder="e.g. 4, 8"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Row Configuration ({previewTotalSeats} seats total)
              </span>
              <Button type="button" size="sm" variant="secondary" onClick={handleAddRow}>
                <Plus size={13} className="mr-1" /> Add Row
              </Button>
            </div>

            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {rows.map((r, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-3">
                    <Input
                      value={r.label}
                      onChange={(e) => handleRowChange(idx, 'label', e.target.value.toUpperCase())}
                      placeholder="Row"
                      required
                    />
                  </div>
                  <div className="col-span-3">
                    <Input
                      type="number"
                      min="1"
                      max="30"
                      value={r.seatCount}
                      onChange={(e) => handleRowChange(idx, 'seatCount', e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-span-5">
                    <Select
                      value={r.category}
                      onChange={(e) => handleRowChange(idx, 'category', e.target.value)}
                      options={[
                        { value: 'standard', label: 'Standard' },
                        { value: 'premium', label: 'Premium (Gold)' },
                        { value: 'recliner', label: 'Recliner (Violet)' }
                      ]}
                    />
                  </div>
                  <div className="col-span-1 flex justify-end">
                    <button
                      type="button"
                      disabled={rows.length <= 1}
                      onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 text-red-400 hover:bg-red-500/10 rounded disabled:opacity-30"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Live Auditorium Preview */}
          <div className="rounded-xl bg-cinema-950 border border-white/10 p-4 space-y-3">
            <p className="text-[11px] uppercase tracking-widest text-center text-primary-300 font-semibold">
              Live Seat Grid Preview
            </p>
            <div className="overflow-x-auto pb-1">
              <div className="min-w-max mx-auto flex flex-col gap-1.5 items-center">
                {rows.map((r, rIdx) => (
                  <div key={`${r.label}-${rIdx}`} className="flex items-center gap-2">
                    <span className="w-5 text-[10px] font-bold text-slate-400 text-right">
                      {r.label}
                    </span>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: Number(r.seatCount || 0) }, (_, i) => i + 1).map(
                        (num) => {
                          const catClass =
                            r.category === 'premium'
                              ? 'border-gold-400/80 text-gold-400'
                              : r.category === 'recliner'
                                ? 'border-violet-400/80 text-violet-300'
                                : 'border-slate-500 text-slate-300';
                          return (
                            <React.Fragment key={num}>
                              <span
                                className={`w-5 h-5 rounded border text-[9px] flex items-center justify-center ${catClass}`}
                              >
                                {num}
                              </span>
                              {previewAisles.has(num) && <span className="w-3 inline-block" />}
                            </React.Fragment>
                          );
                        }
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setScreenModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={savingScreen}>
              {savingScreen ? 'Saving...' : 'Save Screen Layout'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteDialog)}
        title={`Delete ${deleteDialog?.type === 'theatre' ? 'Theatre' : 'Screen'}?`}
        message="Deletion is automatically blocked if future scheduled shows or confirmed bookings exist."
        confirmText={deleting ? 'Deleting...' : 'Delete'}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setDeleteDialog(null)}
        variant="danger"
      />
    </DashboardLayout>
  );
};

export default AdminTheatres;
