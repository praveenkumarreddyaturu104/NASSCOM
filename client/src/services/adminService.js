import api from './api';

const adminService = {
  getStats: async () => {
    const { data } = await api.get('/admin/stats');
    return data;
  },

  getBookings: async (params = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
    );
    const { data } = await api.get('/admin/bookings', { params: cleanParams });
    return data;
  },

  verifyTicket: async (qrToken) => {
    const { data } = await api.post('/admin/tickets/verify', { qrToken });
    return data;
  },

  lookupTicket: async (bookingRef) => {
    const { data } = await api.get('/admin/tickets/lookup', {
      params: { bookingRef }
    });
    return data;
  }
};

export default adminService;
