import api from './api';

const showService = {
  getShows: async (params = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
    );
    const { data } = await api.get('/shows', { params: cleanParams });
    return data;
  },

  getAdminShows: async (params = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
    );
    const { data } = await api.get('/shows/admin/list', { params: cleanParams });
    return data;
  },

  getShowById: async (id) => {
    const { data } = await api.get(`/shows/${id}`);
    return data;
  },

  createShow: async (payload) => {
    const { data } = await api.post('/shows', payload);
    return data;
  },

  updateShow: async (id, payload) => {
    const { data } = await api.put(`/shows/${id}`, payload);
    return data;
  },

  deleteShow: async (id) => {
    const { data } = await api.delete(`/shows/${id}`);
    return data;
  },

  cancelShow: async (id, reason = '') => {
    const { data } = await api.patch(`/shows/${id}/cancel`, { reason });
    return data;
  }
};

export default showService;
