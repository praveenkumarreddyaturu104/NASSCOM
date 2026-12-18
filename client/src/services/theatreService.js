import api from './api';

const theatreService = {
  getTheatres: async (params = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
    );
    const { data } = await api.get('/theatres', { params: cleanParams });
    return data;
  },

  getCities: async () => {
    const { data } = await api.get('/theatres/cities');
    return data;
  },

  getTheatreById: async (id) => {
    const { data } = await api.get(`/theatres/${id}`);
    return data;
  },

  createTheatre: async (payload) => {
    const { data } = await api.post('/theatres', payload);
    return data;
  },

  updateTheatre: async (id, payload) => {
    const { data } = await api.put(`/theatres/${id}`, payload);
    return data;
  },

  deleteTheatre: async (id) => {
    const { data } = await api.delete(`/theatres/${id}`);
    return data;
  },

  addScreen: async (theatreId, payload) => {
    const { data } = await api.post(`/theatres/${theatreId}/screens`, payload);
    return data;
  },

  updateScreen: async (theatreId, screenId, payload) => {
    const { data } = await api.put(`/theatres/${theatreId}/screens/${screenId}`, payload);
    return data;
  },

  deleteScreen: async (theatreId, screenId) => {
    const { data } = await api.delete(`/theatres/${theatreId}/screens/${screenId}`);
    return data;
  }
};

export default theatreService;
