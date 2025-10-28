// HTTP клієнт з автоматичним додаванням Bearer токена
import axios from 'axios';

// Базові налаштування API
const API_BASE_URL = process.env.REACT_APP_API_URL || '';

// Визначаємо середовище
const isDevelopment = process.env.NODE_ENV === 'development' ||
                     window.location.hostname === 'localhost' ||
                     window.location.hostname === '127.0.0.1';

// Створюємо інстанс axios
const apiClient = axios.create({
    baseURL: API_BASE_URL,
    timeout: 30000,
    headers: {
        'Content-Type': 'application/json',
    },
    // Для розробки - без credentials (щоб уникнути CORS), для production - з credentials
    withCredentials: !isDevelopment
});

// Функція для отримання токена з безпечного сховища
const getAccessToken = () => {
    try {
        return localStorage.getItem('mil_access_token');
    } catch (error) {
        console.error('Error getting access token:', error);
        return null;
    }
};

// Функція для оновлення токена
const refreshAccessToken = async () => {
    try {
        const refreshToken = sessionStorage.getItem('mil_refresh_token');
        if (!refreshToken) {
            throw new Error('No refresh token available');
        }

        const response = await axios.post(`${API_BASE_URL}/api/v1/auth/refresh`, {
            refresh_token: refreshToken
        }, {
            withCredentials: !isDevelopment
        });

        if (response.data.access_token) {
            localStorage.setItem('mil_access_token', response.data.access_token);
            if (response.data.refresh_token) {
                sessionStorage.setItem('mil_refresh_token', response.data.refresh_token);
            }
            return response.data.access_token;
        }
    } catch (error) {
        console.error('Token refresh failed:', error);
        // Очищуємо токени при невдалому оновленні
        localStorage.removeItem('mil_access_token');
        sessionStorage.removeItem('mil_refresh_token');
        throw error;
    }
};

// Request interceptor - додаємо Bearer токен до кожного запиту
apiClient.interceptors.request.use(
    (config) => {
        const token = getAccessToken();
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        // Додаємо заголовки безпеки
        config.headers['X-Requested-With'] = 'XMLHttpRequest';

        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Response interceptor - обробка помилок автентифікації
apiClient.interceptors.response.use(
    (response) => {
        return response;
    },
    async (error) => {
        const originalRequest = error.config;

        // Якщо помилка 401 (Unauthorized) і запит ще не повторювався
        if (error.response?.status === 401 && !originalRequest._retry) {
            originalRequest._retry = true;

            try {
                // Пробуємо оновити токен
                const newToken = await refreshAccessToken();

                if (newToken) {
                    // Повторюємо оригінальний запит з новим токеном
                        originalRequest.headers.Authorization = `Bearer ${newToken}`;
                    return apiClient(originalRequest);
                }
            } catch (refreshError) {
                // Якщо оновлення не вдалося, перенаправляємо на логін
                // Це може бути оброблено через AuthContext
                console.error('Token refresh failed completely:', refreshError);

                // Очищуємо токени
                localStorage.removeItem('mil_access_token');
                sessionStorage.removeItem('mil_refresh_token');

                // Можна викликати глобальний callback для обробки виходу
                if (window.onAuthFailure) {
                    window.onAuthFailure();
                }

                return Promise.reject(refreshError);
            }
        }

        return Promise.reject(error);
    }
);

// Функції для роботи з API без токена (для автентифікації)
export const publicApiClient = {
    // Автоматичний вхід через /login (сертифікат передається автоматично через nginx)
    login: async () => {
        // Перевіряємо чи це localhost
        const isLocalhost = window.location.hostname === 'localhost' ||
                           window.location.hostname === '127.0.0.1' ||
                           window.location.hostname === '';

        let requestData = null;

        // Якщо localhost - використовуємо тестові дані сертифіката
        if (isLocalhost) {
            requestData = {
                certificate_cn: "admin@radiomonitoring.local",
                certificate_serial: "ABC123DEF456",
                certificate_fingerprint: "12:34:56:78:90:AB:CD:EF:12:34:56:78:90:AB:CD:EF:12:34:56:78"
            };
        }

        const response = await axios.post(`${API_BASE_URL}/api/v1/auth/login`, requestData, {
            withCredentials: !isDevelopment
        });
        return response.data;
    },

    // Логін через сертифікат
    loginWithCertificate: async (certificateData) => {
        const response = await axios.post(`${API_BASE_URL}/api/v1/auth/login`, certificateData, {
            withCredentials: !isDevelopment
        });
        return response.data;
    },

    // Оновлення токена
    refreshToken: async (refreshToken) => {
        const response = await axios.post(`${API_BASE_URL}/api/v1/auth/refresh`, {
            refresh_token: refreshToken
        }, {
            withCredentials: !isDevelopment
        });
        return response.data;
    }
};

// Функції для роботи з API з токеном
export const authenticatedApiClient = {
    // Отримання інформації про поточного користувача
    getCurrentUser: async () => {
        const response = await apiClient.get('/api/v1/auth/me');
        return response.data;
    },

    // Вихід
    logout: async (refreshToken) => {
        const response = await apiClient.post('/api/v1/auth/logout', {
            refresh_token: refreshToken
        });
        return response.data;
    },

    // Отримання сесій користувача
    getSessions: async () => {
        const response = await apiClient.get('/api/v1/auth/sessions');
        return response.data;
    }
};

// Загальні API функції
export const api = {
    // Health check
    health: async () => {
        const response = await apiClient.get('/health');
        return response.data;
    },

    // Користувачі
    users: {
        list: async (params = {}) => {
            const response = await apiClient.get('/api/v1/users/', { params });
            return response.data;
        },
        get: async (userId) => {
            const response = await apiClient.get(`/api/v1/users/${userId}`);
            return response.data;
        },
        create: async (userData) => {
            const response = await apiClient.post('/api/v1/users/', userData);
            return response.data;
        },
        update: async (userId, userData) => {
            const response = await apiClient.patch(`/api/v1/users/${userId}`, userData);
            return response.data;
        }
    },

    // Спостереження
    observations: {
        list: async (params = {}) => {
            const response = await apiClient.get('/api/v1/observations/', { params });
            return response.data;
        },
        get: async (observationId) => {
            const response = await apiClient.get(`/api/v1/observations/${observationId}`);
            return response.data;
        },
        create: async (observationData) => {
            const response = await apiClient.post('/api/v1/observations/', observationData);
            return response.data;
        },
        update: async (observationId, observationData) => {
            const response = await apiClient.put(`/api/v1/observations/${observationId}`, observationData);
            return response.data;
        },
        markDisappeared: async (observationId, disappearedData) => {
            const response = await apiClient.post(`/api/v1/observations/${observationId}/disappeared`, disappearedData);
            return response.data;
        }
    },

    // Пости
    posts: {
        list: async (params = {}) => {
            const response = await apiClient.get('/api/v1/posts/', { params });
            return response.data;
        },
        get: async (postId) => {
            const response = await apiClient.get(`/api/v1/posts/${postId}`);
            return response.data;
        },
        create: async (postData) => {
            const response = await apiClient.post('/api/v1/posts/', postData);
            return response.data;
        }
    },

    // Медіа файли
    media: {
        list: async (params = {}) => {
            const response = await apiClient.get('/api/v1/media/', { params });
            return response.data;
        },
        getInfo: async (mediaId) => {
            const response = await apiClient.get(`/api/v1/media/media/${mediaId}/info`);
            return response.data;
        },
        download: async (mediaId, params = {}) => {
            const response = await apiClient.get(`/api/v1/media/media/${mediaId}/download`, {
                params,
                responseType: 'blob'
            });
            return response.data;
        },
        delete: async (mediaId) => {
            const response = await apiClient.delete(`/api/v1/media/media/${mediaId}`);
            return response.data;
        },
        startChunkedUpload: async (uploadData) => {
            const response = await apiClient.post('/api/v1/media/media/upload/chunked/start', uploadData);
            return response.data;
        },
        uploadChunk: async (uploadId, chunkNumber, file) => {
            const formData = new FormData();
            formData.append('upload_id', uploadId);
            formData.append('chunk_number', chunkNumber);
            formData.append('chunk_file', file);

            const response = await apiClient.post('/api/v1/media/media/upload/chunked/chunk', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data'
                }
            });
            return response.data;
        },
        checkUploadSession: async (sessionData) => {
            const response = await apiClient.post('/api/v1/media/check-upload-session', sessionData);
            return response.data;
        },
        resumeUpload: async (sessionData) => {
            const response = await apiClient.post('/api/v1/media/resume-upload', sessionData);
            return response.data;
        }
    }
};

export default apiClient;