import api from './api';

const bookingService = {
  holdSeats: async (showId, seatIds) => {
    const { data } = await api.post('/bookings/hold', { showId, seatIds });
    return data;
  },

  createOrder: async (bookingId) => {
    const { data } = await api.post(`/bookings/${bookingId}/pay`);
    return data;
  },

  simulateTestCheckout: async (bookingId) => {
    const { data } = await api.post(`/bookings/${bookingId}/simulate-checkout`);
    return data;
  },

  verifyPayment: async (bookingId, payload) => {
    const { data } = await api.post(`/bookings/${bookingId}/verify`, payload);
    return data;
  },

  releaseHold: async (bookingId) => {
    const { data } = await api.delete(`/bookings/${bookingId}/hold`);
    return data;
  },

  getMyBookings: async (params = {}) => {
    const { data } = await api.get('/bookings/mine', { params });
    return data;
  },

  getBookingById: async (bookingId) => {
    const { data } = await api.get(`/bookings/${bookingId}`);
    return data;
  },

  downloadTicketPdf: async (bookingId, bookingRef) => {
    const response = await api.get(`/bookings/${bookingId}/ticket`, {
      responseType: 'blob'
    });
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${bookingRef || 'IMovies-Ticket'}.pdf`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  cancelBooking: async (bookingId, reason = '') => {
    const { data } = await api.post(`/bookings/${bookingId}/cancel`, { reason });
    return data;
  }
};

export default bookingService;
