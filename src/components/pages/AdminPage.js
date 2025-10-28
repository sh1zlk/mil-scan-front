import React, { useState, useEffect, useCallback } from 'react';
import { Users, Shield, MapPin, Settings, Plus, Edit3, Trash2, Save, X, Key, Eye, EyeOff, CheckCircle, Upload, FileText } from 'lucide-react';
import CertificateUploadModal from '../forms/CertificateUploadModal';

const AdminPage = () => {
    // Стан активної вкладки
    const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://127.0.0.1:60800';
    const [activeTab, setActiveTab] = useState('users');

    // Стани даних
    const [users, setUsers] = useState([]);
    const [roles, setRoles] = useState([]);
    const [posts, setPosts] = useState([]);

    // Стани модальних вікон
    const [showUserModal, setShowUserModal] = useState(false);
    const [showRoleModal, setShowRoleModal] = useState(false);
    const [showPostModal, setShowPostModal] = useState(false);
    const [showSSLModal, setShowSSLModal] = useState(false);
    const [showCertificateUploadModal, setShowCertificateUploadModal] = useState(false);

    // Стани редагування
    const [editingUser, setEditingUser] = useState(null);
    const [editingRole, setEditingRole] = useState(null);
    const [editingPost, setEditingPost] = useState(null);
    const [currentSSLUser, setCurrentSSLUser] = useState(null);

    // Стан для SSL сертифікату
    const [sslCertData, setSSLCertData] = useState({
        certificate: null,
        cn: '',
        serial: '',
        fingerprint: ''
    });

    const [isLoading, setIsLoading] = useState(false);
    const [showPasswords, setShowPasswords] = useState({});
    const [error, setError] = useState(null);

    // Доступні дозволи для ролей
    const availablePermissions = [
        { id: 'view_observations', name: 'Перегляд спостережень' },
        { id: 'manage_observations', name: 'Управління спостереженнями' },
        { id: 'view_analytics', name: 'Перегляд аналітики' },
        { id: 'export_data', name: 'Експорт даних' },
        { id: 'manage_users', name: 'Управління користувачами' },
        { id: 'manage_posts', name: 'Управління постами' },
        { id: 'system_admin', name: 'Системне адміністрування' }
    ];

    // API helper функції
    const getAuthHeaders = () => {
        const token = localStorage.getItem('access_token');
        const headers = {
            'Content-Type': 'application/json'
        };

        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
            console.log('[+] Використовується Bearer token для API запиту');
        } else {
            console.log('[!] Bearer token не знайдено в localStorage');
        }

        return headers;
    };

    // Функція для оновлення access token за допомогою refresh token
    const refreshAccessToken = async () => {
        const refreshToken = localStorage.getItem('refresh_token');
        if (!refreshToken) {
            throw new Error('Refresh token не знайдено');
        }

        try {
            const response = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${refreshToken}`
                }
            });

            if (response.ok) {
                const result = await response.json();
                localStorage.setItem('access_token', result.access_token);
                if (result.refresh_token) {
                    localStorage.setItem('refresh_token', result.refresh_token);
                }
                console.log('[+] Access token успішно оновлено');
                return result.access_token;
            } else {
                throw new Error('Не вдалося оновити токен');
            }
        } catch (error) {
            console.error('Помилка оновлення токену:', error);
            // Якщо не вдалося оновити токен, очищуємо localStorage
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
            throw error;
        }
    };

    const handleApiError = (error, context) => {
        console.error(`API Error in ${context}:`, error);
        setError(`Помилка ${context}: ${error.message}`);
        setTimeout(() => setError(null), 5000);
    };

    const makeApiRequest = async (url, options = {}) => {
        try {
            const response = await fetch(url, {
                ...options,
                headers: {
                    ...getAuthHeaders(),
                    ...options.headers
                }
            });

            // Перевіряємо чи відповідь це HTML (404/помилка сервера)
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('text/html')) {
                throw new Error(`Ендпоінт ${url} не знайдено (404) або сервер недоступний`);
            }

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`HTTP ${response.status}: ${errorText}`);
            }

            return await response.json();
        } catch (error) {
            if (error.name === 'SyntaxError' && error.message.includes('Unexpected token')) {
                throw new Error(`Сервер повернув HTML замість JSON. Перевірте чи API працює на ${url}`);
            }
            throw error;
        }
    };

  
    // Завантаження користувачів з API
    const fetchUsers = useCallback(async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/v1/users/?size=100`, {
                headers: getAuthHeaders()
            });

            // Перевіряємо чи відповідь це HTML (404/помилка сервера)
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('text/html')) {
                throw new Error(`Ендпоінт ${API_BASE_URL}/api/v1/users/ не знайдено (404) або сервер недоступний`);
            }

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`HTTP ${response.status}: ${errorText}`);
            }

            // Спробуємо отримати текст відповіді перед парсингом JSON
            const responseText = await response.text();

            // Перевіримо чи це HTML
            if (responseText.trim().startsWith('<!DOCTYPE') || responseText.trim().startsWith('<html')) {
                throw new Error('Сервер повернув HTML сторінку замість JSON API відповіді');
            }

            // Спробуємо парсити як JSON
            let apiUsers;
            try {
                apiUsers = JSON.parse(responseText);
            } catch (jsonError) {
                throw new Error(`Неможливо парсити відповідь як JSON: ${jsonError.message}`);
            }

            // Перевіримо чи apiUsers є масивом
            if (!Array.isArray(apiUsers)) {
                throw new Error('API повернув не масив користувачів');
            }

            // Конвертуємо API дані в формат для UI
            const formattedUsers = apiUsers.map(user => ({
                id: user.id,
                username: user.username,
                username_alias: user.username_alias,
                role_id: 2, // За замовчуванням оператор, оскільки ролі окремо
                post_id: user.post_id,
                is_active: user.is_active,
                last_login: user.last_login_at ? new Date(user.last_login_at).toLocaleString() : 'Ніколи',
                created_at: new Date(user.created_at).toLocaleDateString(),
                ssl_cert_issued: true, // Якщо користувач існує в API, сертифікат видано
                cert_expires_at: 'Н/Д'
            }));

            setUsers(formattedUsers);
            console.log(`[+] Завантажено ${formattedUsers.length} користувачів з API (${API_BASE_URL})`);

        } catch (error) {
            console.error('Помилка завантаження користувачів:', error);
            handleApiError(error, 'завантаження користувачів');

            // Fallback до mock даних
            console.log('[!] Використовуємо тестові дані для користувачів');
            setUsers([
                {
                    id: 1,
                    username: 'operator1',
                    username_alias: 'Оператор 1',
                    role_id: 2,
                    post_id: 1,
                    is_active: true,
                    last_login: new Date(Date.now() - 3600000).toLocaleString(),
                    created_at: new Date(Date.now() - 86400000 * 5).toLocaleDateString(),
                    ssl_cert_issued: true,
                    cert_expires_at: new Date(Date.now() + 86400000 * 300).toLocaleDateString()
                },
                {
                    id: 2,
                    username: 'admin',
                    username_alias: 'Системний адміністратор',
                    role_id: 1,
                    post_id: null,
                    is_active: true,
                    last_login: new Date().toLocaleString(),
                    created_at: new Date(Date.now() - 86400000 * 30).toLocaleDateString(),
                    ssl_cert_issued: true,
                    cert_expires_at: new Date(Date.now() + 86400000 * 365).toLocaleDateString()
                },
                {
                    id: 3,
                    username: 'analyst1',
                    username_alias: 'Аналітик 1',
                    role_id: 3,
                    post_id: 2,
                    is_active: false,
                    last_login: new Date(Date.now() - 86400000 * 7).toLocaleString(),
                    created_at: new Date(Date.now() - 86400000 * 15).toLocaleDateString(),
                    ssl_cert_issued: true,
                    cert_expires_at: new Date(Date.now() + 86400000 * 180).toLocaleDateString()
                }
            ]);
        }
    }, [API_BASE_URL]);

    // Завантаження постів з API
    const fetchPosts = useCallback(async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/v1/posts/?limit=100`, {
                headers: getAuthHeaders()
            });

            // Перевіряємо чи відповідь це HTML (404/помилка сервера)
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('text/html')) {
                throw new Error(`Ендпоінт ${API_BASE_URL}/api/v1/posts/ не знайдено (404) або сервер недоступний`);
            }

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`HTTP ${response.status}: ${errorText}`);
            }

            // Спробуємо отримати текст відповіді перед парсингом JSON
            const responseText = await response.text();

            // Перевіримо чи це HTML
            if (responseText.trim().startsWith('<!DOCTYPE') || responseText.trim().startsWith('<html')) {
                throw new Error('Сервер повернув HTML сторінку замість JSON API відповіді');
            }

            // Спробуємо парсити як JSON
            let apiPosts;
            try {
                apiPosts = JSON.parse(responseText);
            } catch (jsonError) {
                throw new Error(`Неможливо парсити відповідь як JSON: ${jsonError.message}`);
            }

            // Перевіримо чи apiPosts є масивом
            if (!Array.isArray(apiPosts)) {
                throw new Error('API повернув не масив постів');
            }

            // Конвертуємо API дані в формат для UI
            const formattedPosts = apiPosts.map(post => ({
                id: post.id,
                name: post.name,
                code: post.code,
                description: post.description || '',
                region: post.region || '',
                is_active: post.is_active,
                connection_status: post.connection_status || 'offline',
                last_connection: post.last_connection_at ?
                    new Date(post.last_connection_at).toLocaleString() : 'Ніколи',
                operators_count: 0 // Потрібно рахувати окремо
            }));

            setPosts(formattedPosts);
            console.log(`[+] Завантажено ${formattedPosts.length} постів з API (${API_BASE_URL})`);

        } catch (error) {
            console.error('Помилка завантаження постів:', error);
            handleApiError(error, 'завантаження постів');

            // Fallback до mock даних
            console.log('[!] Використовуємо тестові дані для постів');
            setPosts([
                {
                    id: 1,
                    name: 'Пост-1 Центральний',
                    code: 'POST_001',
                    description: 'Центральний пост моніторингу',
                    region: 'Київська область',
                    is_active: true,
                    connection_status: 'online',
                    last_connection: new Date().toLocaleString(),
                    operators_count: 3
                },
                {
                    id: 2,
                    name: 'Пост-2 Східний',
                    code: 'POST_002',
                    description: 'Східний пост спостереження',
                    region: 'Донецька область',
                    is_active: true,
                    connection_status: 'offline',
                    last_connection: new Date(Date.now() - 3600000).toLocaleString(),
                    operators_count: 2
                },
                {
                    id: 3,
                    name: 'Пост-3 Західний',
                    code: 'POST_003',
                    description: 'Західний пост контролю',
                    region: 'Львівська область',
                    is_active: false,
                    connection_status: 'offline',
                    last_connection: 'Ніколи',
                    operators_count: 0
                }
            ]);
        }
    }, [API_BASE_URL]);

    // Завантаження ролей (mock, оскільки немає API ендпоінту)
    const fetchRoles = useCallback(async () => {
        const mockRoles = [
            {
                id: 1,
                name: 'admin',
                display_name: 'Адміністратор',
                permissions: ['view_observations', 'manage_observations', 'view_analytics', 'export_data', 'manage_users', 'manage_posts', 'system_admin'],
                users_count: 1
            },
            {
                id: 2,
                name: 'operator',
                display_name: 'Оператор',
                permissions: ['view_observations', 'manage_observations'],
                users_count: 15
            },
            {
                id: 3,
                name: 'analyst',
                display_name: 'Аналітик',
                permissions: ['view_observations', 'view_analytics', 'export_data'],
                users_count: 5
            }
        ];
        setRoles(mockRoles);
    }, []);

    // Завантаження всіх даних
    const fetchData = useCallback(async () => {
        setIsLoading(true);
        try {
            await Promise.all([
                fetchUsers(),
                fetchPosts(),
                fetchRoles()
            ]);
        } catch (error) {
            handleApiError(error, 'завантаження даних');
        } finally {
            setIsLoading(false);
        }
    }, [fetchUsers, fetchPosts, fetchRoles]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const handleEditUser = (user) => {
        setEditingUser({ ...user, password: '' });
        setShowUserModal(true);
    };

    const handleSaveUser = async () => {
        try {
            setIsLoading(true);

            if (editingUser.id) {
                // Знаходимо оригінальні дані користувача
                const originalUser = users.find(u => u.id === editingUser.id);

                // Формуємо дані для оновлення - тільки ті поля, що змінилися
                const updateData = {};

                // Порівнюємо кожне поле з оригінальним
                if (editingUser.username_alias !== originalUser?.username_alias) {
                    updateData.username_alias = editingUser.username_alias;
                }

                if (editingUser.post_id !== originalUser?.post_id) {
                    updateData.post_id = editingUser.post_id || null;
                }

                if (editingUser.role_id !== originalUser?.role_id) {
                    updateData.role_id = editingUser.role_id || null;
                }

                if (editingUser.is_active !== originalUser?.is_active) {
                    updateData.is_active = editingUser.is_active;
                }

                // Відправляємо запит тільки якщо є зміни
                if (Object.keys(updateData).length > 0) {
                    console.log('[+] Оновлення користувача:', updateData);

                    const response = await fetch(`${API_BASE_URL}/api/v1/users/${editingUser.id}`, {
                        method: 'PATCH',
                        headers: getAuthHeaders(),
                        body: JSON.stringify(updateData)
                    });

                    if (!response.ok) {
                        const errorText = await response.text();
                        throw new Error(`HTTP ${response.status}: ${errorText}`);
                    }

                    console.log('[+] Користувача успішно оновлено');
                    await fetchUsers(); // Перезавантажуємо список
                } else {
                    console.log('[+] Немає змін для збереження');
                }
            } else {
                // Створення нового користувача (тільки через SSL modal)
                alert('Для створення нового користувача використовуйте видачу SSL сертифікату');
                return;
            }

            setShowUserModal(false);
            setEditingUser(null);
        } catch (error) {
            handleApiError(error, 'збереження користувача');
        } finally {
            setIsLoading(false);
        }
    };

    const handleDeleteUser = async (userId) => {
        if (window.confirm('Видалити користувача? Цю дію неможливо відмінити.')) {
            try {
                // Оскільки немає DELETE ендпоінту, використовуємо деактивацію
                const response = await fetch(`${API_BASE_URL}/api/v1/users/${userId}`, {
                    method: 'PATCH',
                    headers: getAuthHeaders(),
                    body: JSON.stringify({ is_active: false })
                });

                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }

                await fetchUsers();
            } catch (error) {
                handleApiError(error, 'видалення користувача');
            }
        }
    };

    // SSL сертифікати
    const handleOpenSSLModal = (user) => {
        setCurrentSSLUser(user);
        const timestamp = new Date().toISOString().replace(/[-:T]/g, '').split('.')[0];
        setSSLCertData({
            certificate: null,
            cn: `CN_${user.username.toUpperCase()}_${timestamp}`,
            serial: `SERIAL_${user.username.toUpperCase()}_${timestamp}`,
            fingerprint: `FINGERPRINT_${user.username.toUpperCase()}_${timestamp}`
        });
        setShowSSLModal(true);
    };

    // Обробник створення користувача з сертифіката
    const handleCreateUserFromCertificate = async (userData) => {
        setIsLoading(true);
        setError(null);

        try {
            const response = await fetch(`${API_BASE_URL}/api/v1/users/`, {
                method: 'POST',
                headers: getAuthHeaders(),
                body: JSON.stringify(userData)
            });

            if (response.ok) {
                const newUser = await response.json();
                setUsers(prev => [...prev, newUser]);
                alert(`Користувач ${userData.username} успішно створений з SSL сертифіката!`);
                await fetchUsers(); // Оновлюємо список користувачів
            } else {
                const errorData = await response.json();
                throw new Error(errorData.detail || 'Не вдалося створити користувача');
            }
        } catch (error) {
            console.error('User creation error:', error);
            setError('Не вдалося створити користувача: ' + error.message);
            throw error;
        } finally {
            setIsLoading(false);
        }
    };

    const handleFileUpload = (event) => {
        const file = event.target.files[0];
        if (file) {
            setSSLCertData(prev => ({ ...prev, certificate: file }));
        }
    };

    const handleIssueSSLCert = async () => {
        if (!sslCertData.certificate) {
            alert('Будь ласка, завантажте файл сертифікату');
            return;
        }

        try {
            setIsLoading(true);

            const timestamp = new Date().toISOString().replace(/[-:T]/g, '').split('.')[0];
            const userApiData = {
                username: `${currentSSLUser.username}_${timestamp}`,
                username_alias: currentSSLUser.username_alias || `${currentSSLUser.username.charAt(0).toUpperCase() + currentSSLUser.username.slice(1)} User`,
                pki_certificate_cn: sslCertData.cn,
                pki_certificate_serial: sslCertData.serial,
                pki_certificate_fingerprint: sslCertData.fingerprint,
                post_id: currentSSLUser.post_id || null
            };

            const response = await fetch(`${API_BASE_URL}/api/v1/users/`, {
                method: 'POST',
                headers: getAuthHeaders(),
                body: JSON.stringify(userApiData)
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(`HTTP error! status: ${response.status}, details: ${JSON.stringify(errorData)}`);
            }

            const result = await response.json();

            alert(`SSL сертифікат успішно видано! Створено користувача з ID: ${result.id}`);

            // Перезавантажуємо користувачів
            await fetchUsers();

            setShowSSLModal(false);
            setCurrentSSLUser(null);
            setSSLCertData({
                certificate: null,
                cn: '',
                serial: '',
                fingerprint: ''
            });

        } catch (error) {
            handleApiError(error, 'видачі сертифікату');
        } finally {
            setIsLoading(false);
        }
    };

    // CRUD Пости
    const handleCreatePost = () => {
        setEditingPost({
            id: null,
            name: '',
            code: '',
            description: '',
            region: '',
            is_active: true
        });
        setShowPostModal(true);
    };

    const handleEditPost = (post) => {
        setEditingPost({ ...post });
        setShowPostModal(true);
    };

    const handleSavePost = async () => {
        try {
            setIsLoading(true);

            const postData = {
                name: editingPost.name,
                code: editingPost.code,
                description: editingPost.description || null,
                region: editingPost.region || null
            };

            if (editingPost.id) {
                // Оскільки немає PATCH для постів, показуємо помилку
                return;
            } else {
                // Створення нового поста
                const response = await fetch(`${API_BASE_URL}/api/v1/posts/`, {
                    method: 'POST',
                    headers: getAuthHeaders(),
                    body: JSON.stringify(postData)
                });

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(`HTTP error! status: ${response.status}, details: ${JSON.stringify(errorData)}`);
                }

                await fetchPosts(); // Перезавантажуємо список
            }

            setShowPostModal(false);
            setEditingPost(null);
        } catch (error) {
            handleApiError(error, 'збереження поста');
        } finally {
            setIsLoading(false);
        }
    };

    // CRUD Ролі (залишається mock)
    const handleCreateRole = () => {
        setEditingRole({
            id: null,
            name: '',
            display_name: '',
            permissions: []
        });
        setShowRoleModal(true);
    };

    const handleEditRole = (role) => {
        setEditingRole({ ...role });
        setShowRoleModal(true);
    };

    const handleSaveRole = async () => {
        try {
            setIsLoading(true);
            await new Promise(resolve => setTimeout(resolve, 1000));

            if (editingRole.id) {
                setRoles(prev => prev.map(role =>
                    role.id === editingRole.id ? editingRole : role
                ));
            } else {
                const newRole = {
                    ...editingRole,
                    id: Date.now(),
                    users_count: 0
                };
                setRoles(prev => [...prev, newRole]);
            }

            setShowRoleModal(false);
            setEditingRole(null);
        } catch (error) {
            handleApiError(error, 'збереження ролі');
        } finally {
            setIsLoading(false);
        }
    };

    // Допоміжні функції
    const getRoleName = (roleId) => {
        return roles.find(role => role.id === roleId)?.display_name || 'Невідома роль';
    };

    const getPostName = (postId) => {
        return posts.find(post => post.id === postId)?.name || 'Невідомий пост';
    };

    const togglePasswordVisibility = (userId) => {
        setShowPasswords(prev => ({
            ...prev,
            [userId]: !prev[userId]
        }));
    };

    const tabs = [
        { id: 'users', name: 'Користувачі', icon: Users },
        { id: 'roles', name: 'Ролі', icon: Shield },
        { id: 'posts', name: 'Пости', icon: MapPin }
    ];

    return (
        <div className="min-h-screen bg-gray-900 p-6">
            {/* Tactical background */}
            <div className="absolute inset-0 opacity-5">
                <div className="w-full h-full"
                     style={{
                         backgroundImage: `
                 linear-gradient(rgba(34, 197, 94, 0.1) 1px, transparent 1px),
                 linear-gradient(90deg, rgba(34, 197, 94, 0.1) 1px, transparent 1px)
               `,
                         backgroundSize: '40px 40px'
                     }}>
                </div>
            </div>

            <div className="relative z-10 max-w-7xl mx-auto">
                {/* Error message */}
                {error && (
                    <div className="mb-4 p-4 bg-red-600 text-white rounded-lg">
                        {error}
                    </div>
                )}

                {/* Login status */}
                <div className="mb-4 p-4 bg-gray-700 rounded-lg flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <span className="text-gray-300">API статус:</span>
                        <span className={`px-2 py-1 text-xs rounded ${localStorage.getItem('access_token') ? 'bg-green-600 text-white' : 'bg-red-600 text-white'}`}>
                            {localStorage.getItem('access_token') ? 'Авторизовано' : 'Не авторизовано'}
                        </span>
                        <span className="text-gray-400">({API_BASE_URL})</span>
                    </div>
                    <button
                        onClick={() => {
                            localStorage.removeItem('access_token');
                            localStorage.removeItem('refresh_token');
                            window.location.reload();
                        }}
                        className="px-3 py-1 bg-red-600 text-white text-sm rounded hover:bg-red-700"
                    >
                        Вийти
                    </button>
                </div>

                {/* Header */}
                <div className="text-center mb-8">
                    <div className="flex items-center justify-center gap-4 mb-4">
                        <Shield className="w-10 h-10 text-red-400" />
                        <div>
                            <h1 className="text-3xl font-bold text-white">
                                Адміністративна панель
                            </h1>
                            <p className="text-gray-400">Управління користувачами, ролями та постами</p>
                        </div>
                        <Settings className="w-10 h-10 text-red-400" />
                    </div>
                    <div className="flex justify-center gap-6 text-sm text-gray-400">
            <span className="flex items-center gap-1">
              <CheckCircle className="w-4 h-4 text-green-400" />
              Система активна
            </span>
                        <span>Час: {new Date().toLocaleString()}</span>
                        <span>Користувачів онлайн: {users.filter(u => u.is_active).length}</span>
                        <span>Постів активних: {posts.filter(p => p.is_active).length}</span>
                    </div>
                </div>

                {/* Navigation Tabs */}
                <div className="mb-8">
                    <div className="flex justify-center gap-2">
                        {tabs.map(tab => {
                            const Icon = tab.icon;
                            return (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`px-6 py-3 rounded-lg flex items-center gap-2 transition-colors ${
                                        activeTab === tab.id
                                            ? 'bg-red-600 text-white'
                                            : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                                    }`}
                                >
                                    <Icon className="w-5 h-5" />
                                    {tab.name}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Content */}
                <div className="bg-gray-800 border border-gray-600 rounded-lg p-6">
                    {/* Користувачі */}
                    {activeTab === 'users' && (
                        <div>
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                    <Users className="w-6 h-6 text-blue-400" />
                                    Користувачі (API)
                                </h2>
                                <div className="flex gap-2">
                                    <button
                                        onClick={fetchUsers}
                                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
                                        disabled={isLoading}
                                    >
                                        {isLoading ? (
                                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        ) : (
                                            'Оновити'
                                        )}
                                    </button>
                                    <button
                                        onClick={() => setShowCertificateUploadModal(true)}
                                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
                                    >
                                        <Upload className="w-4 h-4" />
                                        Завантажити сертифікат
                                    </button>
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                    <tr className="border-b border-gray-600">
                                        <th className="text-left p-3 text-gray-300">Користувач</th>
                                        <th className="text-left p-3 text-gray-300">Пост</th>
                                        <th className="text-left p-3 text-gray-300">SSL сертифікат</th>
                                        <th className="text-left p-3 text-gray-300">Статус</th>
                                        <th className="text-left p-3 text-gray-300">Дії</th>
                                    </tr>
                                    </thead>
                                    <tbody>
                                    {users.map(user => (
                                        <tr key={user.id} className="border-b border-gray-700 hover:bg-gray-700/50">
                                            <td className="p-3">
                                                <div className="font-medium text-white">{user.username}</div>
                                                <div className="text-xs text-gray-400">{user.username_alias}</div>
                                                <div className="text-xs text-gray-400">ID: {user.id}</div>
                                                <div className="text-xs text-gray-400">Створено: {user.created_at}</div>
                                            </td>
                                            <td className="p-3 text-gray-300">{getPostName(user.post_id)}</td>
                                            <td className="p-3">
                                                {user.ssl_cert_issued ? (
                                                    <div>
                              <span className="px-2 py-1 bg-green-600 text-white text-xs rounded block mb-1">
                                Видано
                              </span>
                                                        <div className="text-xs text-gray-400">
                                                            Діє до: {user.cert_expires_at}
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <span className="px-2 py-1 bg-red-600 text-white text-xs rounded">
                              Не видано
                            </span>
                                                )}
                                            </td>
                                            <td className="p-3">
                          <span className={`px-2 py-1 text-xs rounded ${
                              user.is_active ? 'bg-green-600 text-white' : 'bg-gray-600 text-gray-300'
                          }`}>
                            {user.is_active ? 'Активний' : 'Неактивний'}
                          </span>
                                                <div className="text-xs text-gray-400 mt-1">
                                                    Вхід: {user.last_login}
                                                </div>
                                            </td>
                                            <td className="p-3">
                                                <div className="flex gap-1">
                                                    <button
                                                        onClick={() => handleEditUser(user)}
                                                        className="p-1 text-blue-400 hover:text-blue-300"
                                                        title="Редагувати"
                                                    >
                                                        <Edit3 className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        onClick={() => handleOpenSSLModal(user)}
                                                        className="p-1 text-green-400 hover:text-green-300"
                                                        title="Створити нового користувача з SSL"
                                                    >
                                                        <Key className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDeleteUser(user.id)}
                                                        className="p-1 text-red-400 hover:text-red-300"
                                                        title="Деактивувати"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* Ролі */}
                    {activeTab === 'roles' && (
                        <div>
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                    <Shield className="w-6 h-6 text-purple-400" />
                                    Ролі (Mock)
                                </h2>
                                <button
                                    onClick={handleCreateRole}
                                    className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 flex items-center gap-2"
                                >
                                    <Plus className="w-4 h-4" />
                                    Додати роль
                                </button>
                            </div>

                            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {roles.map(role => (
                                    <div key={role.id} className="bg-gray-700 rounded-lg p-4 border border-gray-600">
                                        <div className="flex items-center justify-between mb-3">
                                            <div>
                                                <h3 className="text-lg font-semibold text-white">{role.display_name}</h3>
                                                <p className="text-sm text-gray-400">Код: {role.name}</p>
                                                <p className="text-sm text-gray-400">Користувачів: {role.users_count}</p>
                                            </div>
                                            <div className="flex gap-1">
                                                <button
                                                    onClick={() => handleEditRole(role)}
                                                    className="p-1 text-blue-400 hover:text-blue-300"
                                                >
                                                    <Edit3 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>

                                        <div>
                                            <span className="text-sm text-gray-400 block mb-2">Дозволи:</span>
                                            <div className="flex flex-wrap gap-1">
                                                {role.permissions.slice(0, 3).map(permission => (
                                                    <span key={permission} className="px-2 py-1 bg-gray-600 text-xs rounded text-gray-200">
                            {availablePermissions.find(p => p.id === permission)?.name || permission}
                          </span>
                                                ))}
                                                {role.permissions.length > 3 && (
                                                    <span className="px-2 py-1 bg-gray-600 text-xs rounded text-gray-200">
                            +{role.permissions.length - 3} ще
                          </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Пости */}
                    {activeTab === 'posts' && (
                        <div>
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                    <MapPin className="w-6 h-6 text-green-400" />
                                    Пости (API)
                                </h2>
                                <div className="flex gap-2">
                                    <button
                                        onClick={fetchPosts}
                                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
                                        disabled={isLoading}
                                    >
                                        {isLoading ? (
                                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        ) : (
                                            'Оновити'
                                        )}
                                    </button>
                                    <button
                                        onClick={handleCreatePost}
                                        className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-2"
                                    >
                                        <Plus className="w-4 h-4" />
                                        Додати пост
                                    </button>
                                </div>
                            </div>

                            <div className="grid md:grid-cols-2 gap-6">
                                {posts.map(post => (
                                    <div key={post.id} className="bg-gray-700 rounded-lg p-4 border border-gray-600">
                                        <div className="flex items-center justify-between mb-3">
                                            <div>
                                                <h3 className="text-lg font-semibold text-white">{post.name}</h3>
                                                <p className="text-sm text-gray-400">Код: {post.code}</p>
                                                <p className="text-sm text-gray-400">{post.region}</p>
                                                <p className="text-sm text-gray-400">ID: {post.id}</p>
                                            </div>
                                            <div className="flex items-center gap-2">
                        <span className={`px-2 py-1 text-xs rounded ${
                            post.connection_status === 'online' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'
                        }`}>
                          {post.connection_status === 'online' ? 'Онлайн' : 'Офлайн'}
                        </span>
                                                <button
                                                    onClick={() => handleEditPost(post)}
                                                    className="p-1 text-blue-400 hover:text-blue-300"
                                                >
                                                    <Edit3 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>

                                        <div className="space-y-2 text-sm">
                                            <div className="flex justify-between">
                                                <span className="text-gray-400">Операторів:</span>
                                                <span className="text-white">{post.operators_count}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-gray-400">Останнє підключення:</span>
                                                <span className="text-white">{post.last_connection}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-gray-400">Статус:</span>
                                                <span className={post.is_active ? 'text-green-400' : 'text-red-400'}>
                          {post.is_active ? 'Активний' : 'Неактивний'}
                        </span>
                                            </div>
                                        </div>

                                        {post.description && (
                                            <div className="mt-3 pt-3 border-t border-gray-600">
                                                <p className="text-sm text-gray-300">{post.description}</p>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* SSL Certificate Modal */}
                {showSSLModal && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                        <div className="bg-gray-800 rounded-lg p-6 w-full max-w-lg mx-4">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                                    <Key className="w-5 h-5 text-green-400" />
                                    Створення користувача з SSL сертифікатом
                                </h3>
                                <button
                                    onClick={() => setShowSSLModal(false)}
                                    className="text-gray-400 hover:text-white"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {currentSSLUser && (
                                <div className="mb-4 p-3 bg-gray-700 rounded-lg">
                                    <h4 className="text-white font-medium">Базовий користувач: {currentSSLUser.username}</h4>
                                    <p className="text-gray-400 text-sm">ID: {currentSSLUser.id}</p>
                                    <p className="text-gray-400 text-sm">Пост: {getPostName(currentSSLUser.post_id)}</p>
                                </div>
                            )}

                            <div className="space-y-4">
                                {/* File Upload */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">
                                        Файл сертифікату *
                                    </label>
                                    <div className="border-2 border-dashed border-gray-600 rounded-lg p-4 hover:border-gray-500 transition-colors">
                                        <input
                                            type="file"
                                            id="certificate-upload"
                                            onChange={handleFileUpload}
                                            accept=".crt,.pem,.cert,.cer,.p7b,.p7c,.pfx,.p12"
                                            className="hidden"
                                        />
                                        <label
                                            htmlFor="certificate-upload"
                                            className="flex flex-col items-center justify-center cursor-pointer"
                                        >
                                            {sslCertData.certificate ? (
                                                <div className="text-center">
                                                    <FileText className="w-8 h-8 text-green-400 mx-auto mb-2" />
                                                    <p className="text-green-400 font-medium">{sslCertData.certificate.name}</p>
                                                    <p className="text-gray-400 text-sm">Розмір: {(sslCertData.certificate.size / 1024).toFixed(2)} KB</p>
                                                </div>
                                            ) : (
                                                <div className="text-center">
                                                    <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                                                    <p className="text-gray-300">Клікніть для завантаження файлу</p>
                                                    <p className="text-gray-400 text-sm">Підтримувані формати: .crt, .pem, .cert, .cer, .p7b, .p7c, .pfx, .p12</p>
                                                </div>
                                            )}
                                        </label>
                                    </div>
                                </div>

                                {/* Certificate Details */}
                                <div className="grid grid-cols-1 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-300 mb-1">
                                            Common Name (CN)
                                        </label>
                                        <input
                                            type="text"
                                            value={sslCertData.cn}
                                            onChange={(e) => setSSLCertData(prev => ({ ...prev, cn: e.target.value }))}
                                            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm"
                                            placeholder="CN_USERNAME_TIMESTAMP"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-300 mb-1">
                                            Serial Number
                                        </label>
                                        <input
                                            type="text"
                                            value={sslCertData.serial}
                                            onChange={(e) => setSSLCertData(prev => ({ ...prev, serial: e.target.value }))}
                                            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm"
                                            placeholder="SERIAL_USERNAME_TIMESTAMP"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-300 mb-1">
                                            Fingerprint
                                        </label>
                                        <input
                                            type="text"
                                            value={sslCertData.fingerprint}
                                            onChange={(e) => setSSLCertData(prev => ({ ...prev, fingerprint: e.target.value }))}
                                            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm"
                                            placeholder="FINGERPRINT_USERNAME_TIMESTAMP"
                                        />
                                    </div>
                                </div>

                                {/* API Data Preview */}
                                <div className="bg-gray-900 border border-gray-600 rounded p-3">
                                    <h5 className="text-sm font-medium text-gray-300 mb-2">Дані для API:</h5>
                                    <pre className="text-xs text-gray-400 overflow-x-auto">
{currentSSLUser && JSON.stringify({
    username: `${currentSSLUser.username}_${new Date().toISOString().replace(/[-:T]/g, '').split('.')[0]}`,
    username_alias: currentSSLUser.username_alias || `${currentSSLUser.username.charAt(0).toUpperCase() + currentSSLUser.username.slice(1)} User`,
    pki_certificate_cn: sslCertData.cn,
    pki_certificate_serial: sslCertData.serial,
    pki_certificate_fingerprint: sslCertData.fingerprint,
    post_id: currentSSLUser.post_id
}, null, 2)}
                                    </pre>
                                </div>
                            </div>

                            <div className="flex gap-3 mt-6">
                                <button
                                    onClick={handleIssueSSLCert}
                                    disabled={isLoading || !sslCertData.certificate}
                                    className="flex-1 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                >
                                    {isLoading ? (
                                        <>
                                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                            Створення користувача...
                                        </>
                                    ) : (
                                        <>
                                            <Key className="w-4 h-4" />
                                            Створити користувача
                                        </>
                                    )}
                                </button>
                                <button
                                    onClick={() => setShowSSLModal(false)}
                                    disabled={isLoading}
                                    className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 disabled:opacity-50"
                                >
                                    Скасувати
                                </button>
                            </div>
                        </div>
                    </div>
                )}


                {/* Post Modal */}
                {showPostModal && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                        <div className="bg-gray-800 rounded-lg p-6 w-full max-w-md mx-4">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-lg font-semibold text-white">
                                    {editingPost?.id ? 'Редагувати пост' : 'Новий пост'}
                                </h3>
                                <button
                                    onClick={() => setShowPostModal(false)}
                                    className="text-gray-400 hover:text-white"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-1">
                                        Назва поста *
                                    </label>
                                    <input
                                        type="text"
                                        value={editingPost?.name || ''}
                                        onChange={(e) => setEditingPost(prev => ({ ...prev, name: e.target.value }))}
                                        className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-1">
                                        Код поста *
                                    </label>
                                    <input
                                        type="text"
                                        value={editingPost?.code || ''}
                                        onChange={(e) => setEditingPost(prev => ({ ...prev, code: e.target.value }))}
                                        className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white"
                                        placeholder="POST_001"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-1">
                                        Регіон
                                    </label>
                                    <input
                                        type="text"
                                        value={editingPost?.region || ''}
                                        onChange={(e) => setEditingPost(prev => ({ ...prev, region: e.target.value }))}
                                        className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white"
                                        placeholder="Київська область"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-1">
                                        Опис
                                    </label>
                                    <textarea
                                        value={editingPost?.description || ''}
                                        onChange={(e) => setEditingPost(prev => ({ ...prev, description: e.target.value }))}
                                        className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white"
                                        rows={3}
                                        placeholder="Опис поста моніторингу"
                                    />
                                </div>

                            </div>

                            <div className="flex gap-3 mt-6">
                                <button
                                    onClick={handleSavePost}
                                    disabled={isLoading || editingPost?.id}
                                    className="flex-1 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                >
                                    {isLoading ? (
                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    ) : (
                                        <Save className="w-4 h-4" />
                                    )}
                                    {editingPost?.id ? 'Недоступно' : 'Створити пост'}
                                </button>
                                <button
                                    onClick={() => setShowPostModal(false)}
                                    className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
                                >
                                    Скасувати
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* User Modal */}
                {showUserModal && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                        <div className="bg-gray-800 rounded-lg p-6 w-full max-w-md mx-4">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-lg font-semibold text-white">
                                    Редагувати користувача
                                </h3>
                                <button
                                    onClick={() => setShowUserModal(false)}
                                    className="text-gray-400 hover:text-white"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-1">
                                        Ім'я користувача
                                    </label>
                                    <input
                                        type="text"
                                        value={editingUser?.username || ''}
                                        disabled
                                        className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-gray-400"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-1">
                                        Відображуване ім'я
                                    </label>
                                    <input
                                        type="text"
                                        value={editingUser?.username_alias || ''}
                                        onChange={(e) => setEditingUser(prev => ({ ...prev, username_alias: e.target.value }))}
                                        className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-1">
                                        Роль
                                    </label>
                                    <select
                                        value={editingUser?.role_id ?? ''}
                                        onChange={(e) => {
                                            const value = e.target.value;
                                            setEditingUser(prev => ({
                                                ...prev,
                                                role_id: value ? parseInt(value) : null
                                            }));
                                        }}
                                        className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white"
                                    >
                                        <option value="">Оберіть роль</option>
                                        {roles.map(role => (
                                            <option key={role.id} value={role.id}>
                                                {role.display_name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-1">
                                        Пост
                                    </label>
                                    <select
                                        value={editingUser?.post_id ?? ''}
                                        onChange={(e) => {
                                            const value = e.target.value;
                                            setEditingUser(prev => ({
                                                ...prev,
                                                post_id: value ? parseInt(value) : null
                                            }));
                                        }}
                                        className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white"
                                    >
                                        <option value="">Оберіть пост</option>
                                        {posts.map(post => (
                                            <option key={post.id} value={post.id}>
                                                {post.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="flex items-center gap-2 text-sm text-gray-300">
                                        <input
                                            type="checkbox"
                                            checked={editingUser?.is_active || false}
                                            onChange={(e) => setEditingUser(prev => ({ ...prev, is_active: e.target.checked }))}
                                            className="rounded"
                                        />
                                        Активний користувач
                                    </label>
                                </div>
                            </div>

                            <div className="flex gap-3 mt-6">
                                <button
                                    onClick={handleSaveUser}
                                    disabled={isLoading}
                                    className="flex-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
                                >
                                    {isLoading ? (
                                        <>
                                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                            Збереження...
                                        </>
                                    ) : (
                                        <>
                                            <Save className="w-4 h-4" />
                                            Зберегти
                                        </>
                                    )}
                                </button>
                                <button
                                    onClick={() => setShowUserModal(false)}
                                    className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
                                >
                                    Скасувати
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Role Modal */}
                {showRoleModal && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                        <div className="bg-gray-800 rounded-lg p-6 w-full max-w-lg mx-4">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-lg font-semibold text-white">
                                    {editingRole?.id ? 'Редагувати роль' : 'Нова роль'}
                                </h3>
                                <button
                                    onClick={() => setShowRoleModal(false)}
                                    className="text-gray-400 hover:text-white"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-1">
                                        Системна назва *
                                    </label>
                                    <input
                                        type="text"
                                        value={editingRole?.name || ''}
                                        onChange={(e) => setEditingRole(prev => ({ ...prev, name: e.target.value }))}
                                        className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white"
                                        placeholder="operator"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-1">
                                        Відображувана назва *
                                    </label>
                                    <input
                                        type="text"
                                        value={editingRole?.display_name || ''}
                                        onChange={(e) => setEditingRole(prev => ({ ...prev, display_name: e.target.value }))}
                                        className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white"
                                        placeholder="Оператор"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">
                                        Дозволи
                                    </label>
                                    <div className="space-y-2 max-h-48 overflow-y-auto border border-gray-600 rounded p-3">
                                        {availablePermissions.map(permission => (
                                            <label key={permission.id} className="flex items-center gap-2">
                                                <input
                                                    type="checkbox"
                                                    checked={editingRole?.permissions?.includes(permission.id) || false}
                                                    onChange={(e) => {
                                                        setEditingRole(prev => ({
                                                            ...prev,
                                                            permissions: e.target.checked
                                                                ? [...(prev.permissions || []), permission.id]
                                                                : (prev.permissions || []).filter(p => p !== permission.id)
                                                        }));
                                                    }}
                                                    className="rounded"
                                                />
                                                <span className="text-sm text-gray-300">{permission.name}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="flex gap-3 mt-6">
                                <button
                                    onClick={handleSaveRole}
                                    disabled={isLoading}
                                    className="flex-1 px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700 disabled:opacity-50 flex items-center justify-center gap-2"
                                >
                                    {isLoading ? (
                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    ) : (
                                        <Save className="w-4 h-4" />
                                    )}
                                    Зберегти
                                </button>
                                <button
                                    onClick={() => setShowRoleModal(false)}
                                    className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
                                >
                                    Скасувати
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Certificate Upload Modal */}
            <CertificateUploadModal
                isOpen={showCertificateUploadModal}
                onClose={() => setShowCertificateUploadModal(false)}
                posts={posts}
                roles={roles}
                onUserCreated={handleCreateUserFromCertificate}
                isLoading={isLoading}
            />
        </div>
    );
};

export default AdminPage;