import api from './api';

const movieService = {
  getMovies: async (params = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
    );
    const { data } = await api.get('/movies', { params: cleanParams });
    return data;
  },

  getFilterMeta: async () => {
    const { data } = await api.get('/movies/meta/filters');
    return data;
  },

  getMovieById: async (id, params = {}) => {
    const { data } = await api.get(`/movies/${id}`, { params });
    return data;
  },

  createMovie: async (formData) => {
    const isMultipart = formData instanceof FormData;
    const { data } = await api.post('/movies', formData, {
      headers: isMultipart ? { 'Content-Type': 'multipart/form-data' } : undefined
    });
    return data;
  },

  updateMovie: async (id, formData) => {
    const isMultipart = formData instanceof FormData;
    const { data } = await api.put(`/movies/${id}`, formData, {
      headers: isMultipart ? { 'Content-Type': 'multipart/form-data' } : undefined
    });
    return data;
  },

  deleteMovie: async (id) => {
    const { data } = await api.delete(`/movies/${id}`);
    return data;
  }
};

export default movieService;
