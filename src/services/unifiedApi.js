// Універсальний API клієнт - працює тільки з реальним API
import { api } from './apiClient';

// Універсальний API клієнт
const unifiedApi = {
    // Health check
    health: async () => {
        return await api.health();
    },

    // Користувачі
    users: {
        list: async (params = {}) => {
            return await api.users.list(params);
        },
        get: async (userId) => {
            return await api.users.get(userId);
        },
        create: async (userData) => {
            return await api.users.create(userData);
        },
        update: async (userId, userData) => {
            return await api.users.update(userId, userData);
        }
    },

    // Спостереження
    observations: {
        list: async (params = {}) => {
            return await api.observations.list(params);
        },
        get: async (observationId) => {
            return await api.observations.get(observationId);
        },
        create: async (observationData) => {
            return await api.observations.create(observationData);
        },
        update: async (observationId, observationData) => {
            return await api.observations.update(observationId, observationData);
        },
        markDisappeared: async (observationId, disappearedData) => {
            return await api.observations.markDisappeared(observationId, disappearedData);
        }
    },

    // Пости
    posts: {
        list: async (params = {}) => {
            return await api.posts.list(params);
        },
        get: async (postId) => {
            return await api.posts.get(postId);
        },
        create: async (postData) => {
            return await api.posts.create(postData);
        }
    },

    // Медіа файли
    media: {
        list: async (params = {}) => {
            return await api.media.list(params);
        },
        getInfo: async (mediaId) => {
            return await api.media.getInfo(mediaId);
        },
        download: async (mediaId, params = {}) => {
            return await api.media.download(mediaId, params);
        },
        delete: async (mediaId) => {
            return await api.media.delete(mediaId);
        },
        startChunkedUpload: async (uploadData) => {
            return await api.media.startChunkedUpload(uploadData);
        },
        uploadChunk: async (uploadId, chunkNumber, file) => {
            return await api.media.uploadChunk(uploadId, chunkNumber, file);
        },
        checkUploadSession: async (sessionData) => {
            return await api.media.checkUploadSession(sessionData);
        },
        resumeUpload: async (sessionData) => {
            return await api.media.resumeUpload(sessionData);
        }
    },

    // Інформація про режим роботи
    getApiMode: () => {
        return {
            isMock: false,
            isLocalhost: window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1',
            environment: process.env.NODE_ENV,
            apiBaseUrl: process.env.REACT_APP_API_URL || window.location.origin
        };
    }
};

export default unifiedApi;