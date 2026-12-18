export const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(Number(amount || 0));

export const formatDate = (dateInput, options = { day: 'numeric', month: 'short', year: 'numeric' }) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', options).format(d);
};

export const formatTime = (dateInput) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).format(d);
};

export const formatDuration = (minutes) => {
  const mins = Number(minutes || 0);
  if (!mins) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

export const toLocalDateKey = (dateInput = new Date()) => {
  const d = new Date(dateInput);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const getNext7Days = () => {
  const days = [];
  const today = new Date();
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    days.push({
      key: toLocalDateKey(d),
      dow: i === 0 ? 'Today' : new Intl.DateTimeFormat('en-IN', { weekday: 'short' }).format(d),
      num: new Intl.DateTimeFormat('en-IN', { day: '2-digit' }).format(d),
      month: new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(d),
      full: new Intl.DateTimeFormat('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short'
      }).format(d)
    });
  }
  return days;
};
