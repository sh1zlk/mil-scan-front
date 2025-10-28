// Mock API клієнт для розробки на localhost
import { useMockData } from '../utils/environment';

const mockUsers = [
    {
        id: 1,
        username: 'admin@radiomonitoring.local',
        username_alias: 'Адміністратор системи',
        email: 'admin@radiomonitoring.local',
        role: 'admin',
        is_active: true,
        post_id: 1,
        permissions: ['view_observations', 'manage_observations', 'view_analytics', 'system_admin', 'manage_users', 'manage_posts'],
        created_at: '2024-01-01T00:00:00Z',
        last_login_at: new Date().toISOString()
    },
    {
        id: 2,
        username: 'operator1@radiomonitoring.local',
        username_alias: 'Оператор 1',
        email: 'operator1@radiomonitoring.local',
        role: 'operator',
        is_active: true,
        post_id: 1,
        permissions: ['view_observations', 'manage_observations', 'view_analytics'],
        created_at: '2024-01-01T00:00:00Z',
        last_login_at: new Date().toISOString()
    },
    {
        id: 3,
        username: 'operator2@radiomonitoring.local',
        username_alias: 'Оператор 2',
        email: 'operator2@radiomonitoring.local',
        role: 'operator',
        is_active: true,
        post_id: 2,
        permissions: ['view_observations', 'manage_observations'],
        created_at: '2024-01-01T00:00:00Z',
        last_login_at: new Date().toISOString()
    }
];

const mockPosts = [
    {
        id: 1,
        name: 'Пост спостереження №1 - Київ',
        code: 'KIEV-001',
        description: 'Центральний пост моніторингу в м. Київ',
        region: 'Київська область',
        is_active: true,
        connection_status: 'online',
        last_connection_at: new Date().toISOString(),
        created_at: '2024-01-01T00:00:00Z',
        updated_at: new Date().toISOString()
    },
    {
        id: 2,
        name: 'Пост спостереження №2 - Львів',
        code: 'LVIV-001',
        description: 'Західний пост моніторингу в м. Львів',
        region: 'Львівська область',
        is_active: true,
        connection_status: 'online',
        last_connection_at: new Date().toISOString(),
        created_at: '2024-01-01T00:00:00Z',
        updated_at: new Date().toISOString()
    }
];

const mockObservations = [
    {
        id: 1,
        user_id: 1,
        post_id: 1,
        signal_type_id: 1,
        frequency_min: '87.500',
        frequency_max: '108.000',
        frequency_center: '98.500',
        bandwidth: '20.500',
        observed_at: new Date().toISOString(),
        duration_seconds: 3600,
        comment: 'Тестове спостереження FM діапазону',
        status: 'active',
        confidence_level: 'high',
        is_deleted: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    },
    {
        id: 2,
        user_id: 2,
        post_id: 1,
        signal_type_id: 2,
        frequency_min: '144.000',
        frequency_max: '146.000',
        frequency_center: '145.000',
        bandwidth: '2.000',
        video_frequency_min: null,
        video_frequency_max: null,
        observed_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        duration_seconds: 1800,
        comment: 'Активність в аматорському діапазоні',
        status: 'active',
        confidence_level: 'medium',
        is_deleted: false,
        created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        updated_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
    }
];

// Симуляція затримки мережі
const delay = (ms = 500) => new Promise(resolve => setTimeout(resolve, ms));

// Симуляція помилок
const simulateError = (errorRate = 0.05) => {
    if (Math.random() < errorRate) {
        throw new Error('Simulated network error');
    }
};

export const mockPublicApi = {
    // Отримання інформації про сертифікат
    getCertificateInfo: async () => {
        await delay(300);
        simulateError(0.02);

        // Симуляція даних сертифіката від nginx
        return {
            certificate_cn: 'admin@radiomonitoring.local',
            certificate_serial: '7149D5B4BB186BDD281C33B64D8E85852A6374AD',
            certificate_fingerprint: '50cc615219b5e4b9adb647ac16509ad7ae5cea82',
            ssl_dn: 'CN=admin@radiomonitoring.local,O=Radio Monitoring,C=UA',
            ssl_issuer: 'CN=Radio Monitoring CA,O=Radio Monitoring,C=UA',
            ssl_verify: 'SUCCESS'
        };
    },

    // Логін через сертифікат
    loginWithCertificate: async (certificateData) => {
        await delay(800);
        simulateError(0.03);

        const { certificate_cn } = certificateData;
        const user = mockUsers.find(u => u.username === certificate_cn);

        if (!user) {
            const error = new Error('User not found');
            error.response = { status: 401 };
            throw error;
        }

        return {
            access_token: `mock_access_token_${Date.now()}_${Math.random().toString(36).substring(2)}`,
            refresh_token: `mock_refresh_token_${Date.now()}_${Math.random().toString(36).substring(2)}`,
            token_type: 'bearer',
            expires_in: 900, // 15 хвилин
            user_id: user.id,
            username: user.username,
            permissions: user.permissions
        };
    },

    // Оновлення токена
    refreshToken: async (refreshToken) => {
        await delay(400);
        simulateError(0.02);

        if (!refreshToken || !refreshToken.startsWith('mock_refresh_token_')) {
            const error = new Error('Invalid refresh token');
            error.response = { status: 401 };
            throw error;
        }

        return {
            access_token: `mock_access_token_${Date.now()}_${Math.random().toString(36).substring(2)}`,
            refresh_token: `mock_refresh_token_${Date.now()}_${Math.random().toString(36).substring(2)}`,
            token_type: 'bearer',
            expires_in: 900
        };
    }
};

export const mockAuthenticatedApi = {
    // Отримання поточного користувача
    getCurrentUser: async () => {
        await delay(200);
        simulateError(0.01);

        return mockUsers[0]; // Повертаємо адміністратора для localhost
    },

    // Вихід
    logout: async (refreshToken) => {
        await delay(300);
        simulateError(0.01);

        return { success: true };
    },

    // Отримання сесій
    getSessions: async () => {
        await delay(300);
        simulateError(0.01);

        return [
            {
                id: 'session_1',
                user_id: 1,
                created_at: new Date().toISOString(),
                last_activity: new Date().toISOString(),
                ip_address: '127.0.0.1',
                user_agent: navigator.userAgent,
                is_active: true
            }
        ];
    },

    // Користувачі
    users: {
        list: async (params = {}) => {
            await delay(400);
            simulateError(0.02);

            const { page = 1, size = 20 } = params;
            const start = (page - 1) * size;
            const end = start + size;

            return {
                data: mockUsers.slice(start, end),
                total: mockUsers.length,
                page,
                size,
                pages: Math.ceil(mockUsers.length / size)
            };
        },

        get: async (userId) => {
            await delay(200);
            simulateError(0.02);

            const user = mockUsers.find(u => u.id === userId);
            if (!user) {
                const error = new Error('User not found');
                error.response = { status: 404 };
                throw error;
            }
            return user;
        },

        create: async (userData) => {
            await delay(600);
            simulateError(0.05);

            const newUser = {
                id: mockUsers.length + 1,
                ...userData,
                created_at: new Date().toISOString(),
                is_active: true,
                last_login_at: null
            };
            mockUsers.push(newUser);
            return newUser;
        },

        update: async (userId, userData) => {
            await delay(500);
            simulateError(0.03);

            const userIndex = mockUsers.findIndex(u => u.id === userId);
            if (userIndex === -1) {
                const error = new Error('User not found');
                error.response = { status: 404 };
                throw error;
            }

            mockUsers[userIndex] = {
                ...mockUsers[userIndex],
                ...userData,
                updated_at: new Date().toISOString()
            };
            return mockUsers[userIndex];
        }
    },

    // Спостереження
    observations: {
        list: async (params = {}) => {
            await delay(300);
            simulateError(0.02);

            const { skip = 0, limit = 100, post_id, status } = params;
            let filtered = [...mockObservations];

            if (post_id) {
                filtered = filtered.filter(o => o.post_id === post_id);
            }
            if (status) {
                filtered = filtered.filter(o => o.status === status);
            }

            const start = parseInt(skip);
            const end = start + parseInt(limit);

            return {
                data: filtered.slice(start, end),
                total: filtered.length,
                skip,
                limit
            };
        },

        get: async (observationId) => {
            await delay(200);
            simulateError(0.02);

            const observation = mockObservations.find(o => o.id === observationId);
            if (!observation) {
                const error = new Error('Observation not found');
                error.response = { status: 404 };
                throw error;
            }
            return observation;
        },

        create: async (observationData) => {
            await delay(500);
            simulateError(0.03);

            const newObservation = {
                id: mockObservations.length + 1,
                user_id: 1, // Поточний користувач
                ...observationData,
                status: 'active',
                confidence_level: observationData.confidence_level || 'medium',
                is_deleted: false,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            };
            mockObservations.push(newObservation);
            return newObservation;
        },

        update: async (observationId, observationData) => {
            await delay(400);
            simulateError(0.03);

            const observationIndex = mockObservations.findIndex(o => o.id === observationId);
            if (observationIndex === -1) {
                const error = new Error('Observation not found');
                error.response = { status: 404 };
                throw error;
            }

            mockObservations[observationIndex] = {
                ...mockObservations[observationIndex],
                ...observationData,
                updated_at: new Date().toISOString()
            };
            return mockObservations[observationIndex];
        },

        markDisappeared: async (observationId, disappearedData) => {
            await delay(300);
            simulateError(0.02);

            const observationIndex = mockObservations.findIndex(o => o.id === observationId);
            if (observationIndex === -1) {
                const error = new Error('Observation not found');
                error.response = { status: 404 };
                throw error;
            }

            mockObservations[observationIndex] = {
                ...mockObservations[observationIndex],
                status: 'disappeared',
                disappeared_at: disappearedData.disappeared_at,
                disappeared_by: 1,
                updated_at: new Date().toISOString()
            };
            return { success: true };
        }
    },

    // Пости
    posts: {
        list: async (params = {}) => {
            await delay(300);
            simulateError(0.01);

            const { skip = 0, limit = 100, is_active } = params;
            let filtered = [...mockPosts];

            if (is_active !== undefined) {
                filtered = filtered.filter(p => p.is_active === is_active);
            }

            const start = parseInt(skip);
            const end = start + parseInt(limit);

            return {
                data: filtered.slice(start, end),
                total: filtered.length,
                skip,
                limit
            };
        },

        get: async (postId) => {
            await delay(200);
            simulateError(0.01);

            const post = mockPosts.find(p => p.id === postId);
            if (!post) {
                const error = new Error('Post not found');
                error.response = { status: 404 };
                throw error;
            }
            return post;
        },

        create: async (postData) => {
            await delay(500);
            simulateError(0.03);

            const newPost = {
                id: mockPosts.length + 1,
                ...postData,
                is_active: true,
                connection_status: 'offline',
                last_connection_at: null,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            };
            mockPosts.push(newPost);
            return newPost;
        }
    },

    // Health check
    health: async () => {
        await delay(100);
        simulateError(0.01);

        return {
            status: 'healthy',
            timestamp: new Date().toISOString(),
            version: '1.0.0-mock',
            environment: 'development',
            timezone: 'UTC',
            database: {
                status: 'connected',
                latency: 5
            },
            services: {
                auth: { status: 'healthy' },
                observations: { status: 'healthy' },
                media: { status: 'healthy' }
            }
        };
    }
};

// Higher-order функція для створення API клієнта з автоматичним переключенням
export const createMockApiClient = () => {
    if (!useMockData()) {
        return null;
    }

    console.log('🔧 Using Mock API (localhost mode)');

    return {
        public: mockPublicApi,
        authenticated: mockAuthenticatedApi,
        health: mockAuthenticatedApi.health,
        users: mockAuthenticatedApi.users,
        observations: mockAuthenticatedApi.observations,
        posts: mockAuthenticatedApi.posts,
        media: {
            list: async () => ({ data: [], total: 0 }),
            getInfo: async () => ({ id: 1, original_filename: 'test.jpg', upload_complete: true }),
            download: async () => new Blob(),
            delete: async () => ({ success: true }),
            startChunkedUpload: async () => ({ upload_id: 'mock_upload_id', media_file_id: 1 }),
            uploadChunk: async () => ({ uploaded: true, remaining_chunks: 0 }),
            checkUploadSession: async () => ({ can_resume: false }),
            resumeUpload: async () => ({ success: true })
        }
    };
};

export default createMockApiClient;