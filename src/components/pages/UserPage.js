import React, { useState, useEffect, useCallback } from 'react';
import { Upload, X, Shield, Radio, Trash2, Edit3, Check, Target, Activity, Eye, Zap, Clock, FileText, AlertTriangle, MapPin } from 'lucide-react';
import Toast from '../notification/Toast'

// Компонент таймера для активних спостережень
const ActiveTimer = ({ observedAt }) => {
    const [timeString, setTimeString] = useState('');

    useEffect(() => {
        const updateTimer = () => {
            if (!observedAt) {
                setTimeString('Невідомо');
                return;
            }

            try {
                const observedTime = new Date(observedAt);
                const now = new Date();
                const diffMs = now - observedTime;

                const seconds = Math.floor(diffMs / 1000);
                const minutes = Math.floor(diffMs / (1000 * 60));
                const hours = Math.floor(minutes / 60);
                const days = Math.floor(hours / 24);

                if (days > 0) {
                    setTimeString(`${days}д ${hours % 24}год ${minutes % 60}хв`);
                } else if (hours > 0) {
                    setTimeString(`${hours}год ${minutes % 60}хв`);
                } else if (minutes > 0) {
                    setTimeString(`${minutes}хв`);
                } else if (seconds > 0) {
                    setTimeString(`${seconds}с`)
                } else {
                    setTimeString('Щойно');
                }
            } catch (error) {
                setTimeString('Невідомо');
            }
        };

        updateTimer();
        const interval = setInterval(updateTimer, 60000); // оновлення кожну хвилину

        return () => clearInterval(interval);
    }, [observedAt]);

    return (
        <span className="text-orange-400 font-medium flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {timeString}
        </span>
    );
};
const UserPage = () => {
    // API Base URL
    const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://127.0.0.1:60800';

    // Отримання токену авторизації
    const getAuthToken = () => localStorage.getItem('access_token');

    // Get Ukrainian time
    const getUkrainianTime = () => {
        return new Date().toLocaleString('sv-SE', {
            timeZone: 'Europe/Kiev',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        }).replace(' ', 'T');
    };

    const statusText = {'active': 'Активний', 'disappeared': 'Неактивний'}
    // Стан форми реєстрації спостереження - відповідає ObservationCreate схемі
    const [formData, setFormData] = useState({
        post_id: null,
        signal_type_id: 1,
        frequency_min: '',
        frequency_max: '',
        video_frequency_min: '', // Додано для відео частоти
        video_frequency_max: '', // Додано для відео частоти
        observed_at: getUkrainianTime(), // для datetime-local input
        duration_seconds: '',
        signal_strength: '',
        modulation_type_id: null,
        comment: '',
        confidence_level: 'medium',

        files: [] // Додано для файлів
    });

    // Стан для довідкових даних
    const [posts, setPosts] = useState([]);
    const [signalTypes, setSignalTypes] = useState([]);
    const [users, setUsers] = useState([]);
    const [usersLoading, setUsersLoading] = useState(true);
    const [toast, setToast] = useState(null);
    const [currentTime, setCurrentTime] = useState(new Date());

    // Стан активних елементів та записів
    const [editingElement, setEditingElement] = useState(null);
    const [editFormData, setEditFormData] = useState({});
    const [activeElements, setActiveElements] = useState([]);
    const [userRecords, setUserRecords] = useState([]);
    const [editingRecord, setEditingRecord] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [uploadProgress, setUploadProgress] = useState({});
    const [currentUser, setCurrentUser] = useState(null);

    // Автоматичний вхід при завантаженні, якщо немає токена
    const token = getAuthToken();
    useEffect(() => {
        if (!token && !loading) {
            testLogin();
        }
    }, [token, loading]);

    // Отримання даних поточного користувача
    const fetchCurrentUser = useCallback(async () => {
        try {
            const response = await apiRequest('/api/v1/auth/me');
            setCurrentUser(response);

            // Встановлюємо пост користувача як пост за замовчуванням
            if (response.post_id && !formData.post_id) {
                setFormData(prev => ({ ...prev, post_id: response.post_id }));
                console.log('[+] Встановлено пост користувача за замовчуванням:', response.post_id);
            }

            console.log('[+] Поточний користувач:', response);
        } catch (error) {
            console.error('Помилка отримання даних користувача:', error);
        }
    }, [formData.post_id]);

    // Функції для Toast
    const showToast = (message, type = 'success') => {
        setToast({ message, type });
    };

    const closeToast = useCallback(() => {
        setToast(null);
    }, []);


    const testLogin = async () => {
        setLoading(true);
        try {
            const loginData = {
                certificate_cn: "admin@radiomonitoring.local",
                certificate_serial: "ABC123DEF456",
                certificate_fingerprint: "12:34:56:78:90:AB:CD:EF:12:34:56:78:90:AB:CD:EF:12:34:56:78"
            };

            console.log('[+] Спроба автентифікації з PKI credentials:', loginData);

            const response = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(loginData)
            });

            if (response.ok) {
                const responseText = await response.text();
                if (responseText.trim().startsWith('<!DOCTYPE') || responseText.trim().startsWith('<html')) {
                    throw new Error('Сервер повернув HTML сторінку замість JSON відповіді');
                }

                const result = JSON.parse(responseText);

                if (result.access_token) {
                    localStorage.setItem('access_token', result.access_token);
                    console.log('[+] Access token збережено');
                }

                if (result.refresh_token) {
                    localStorage.setItem('refresh_token', result.refresh_token);
                    console.log('[+] Refresh token збережено');
                }

                showToast(`Успішно авторизовано!\nКористувач: ${result.username || 'N/A'}\nID: ${result.user_id || 'N/A'}`, 'success');

                // Перезавантажуємо дані після авторизації
                await initializeData();

            } else {
                const errorText = await response.text();
                throw new Error(`HTTP ${response.status}: ${errorText}`);
            }
        } catch (error) {
            console.error('Помилка автентифікації:', error);

            // У випадку помилки створюємо фейковий токен для тестування UI
            const fakeToken = 'fake-user-token-' + Date.now();
            localStorage.setItem('access_token', fakeToken);

            showToast('API недоступний. Створено тестовий токен для роботи з UI.\n\nПомилка: ' + error.message, 'error');

            // Завантажуємо мок дані
            await initializeData();
        } finally {
            setLoading(false);
        }
    };

    // Функція для API запитів
    const apiRequest = async (endpoint, options = {}) => {
        const token = getAuthToken();
        const url = `${API_BASE_URL}${endpoint}`;

        const defaultOptions = {
            headers: {
                'Content-Type': 'application/json',
                ...(token && { 'Authorization': `Bearer ${token}` }),
                ...options.headers
            }
        };

        try {
            const response = await fetch(url, { ...defaultOptions, ...options });

            if (!response.ok) {
                if (response.status === 401) {
                    localStorage.removeItem('access_token');
                    return;
                }

                // Покращена обробка помилок з детальною інформацією
                let errorData;
                try {
                    errorData = await response.json();
                } catch {
                    errorData = { detail: `HTTP ${response.status}: ${response.statusText}` };
                }

                // Логування детальної інформації про помилку
                console.error(`API Error Details:`, {
                    status: response.status,
                    statusText: response.statusText,
                    url: url,
                    errorData: errorData,
                    requestHeaders: defaultOptions.headers,
                    requestMethod: options.method || 'GET'
                });

                // Обробка валідаційних помилок (422)
                if (response.status === 422 && errorData.detail && Array.isArray(errorData.detail)) {
                    const validationErrors = errorData.detail.map(err =>
                        `${err.loc?.join(' → ') || 'Field'}: ${err.msg}`
                    ).join(', ');
                    throw new Error(`Validation Error: ${validationErrors}`);
                }

                throw new Error(errorData.detail || errorData.message || `HTTP ${response.status}: ${response.statusText}`);
            }

            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await response.json();
            }
            return response;
        } catch (error) {
            console.error(`API Error (${endpoint}):`, error);
            throw error;
        }
    };

    // Завантаження постів
    const fetchPosts = useCallback(async () => {
        try {
            const data = await apiRequest('/api/v1/posts/?is_active=true');
            setPosts(data);

            if (data.length > 0 && !formData.post_id) {
                setFormData(prev => ({ ...prev, post_id: data[0].id }));
            }
        } catch (error) {
            console.error('Помилка завантаження постів:', error);
            // Fallback до mock даних
            const mockPosts = [
                { id: 1, name: 'Пост-1 Центральний', is_active: true },
                { id: 2, name: 'Пост-2 Східний', is_active: true }
            ];
            setPosts(mockPosts);
            if (!formData.post_id) {
                setFormData(prev => ({ ...prev, post_id: mockPosts[0].id }));
            }
        }
    }, [formData.post_id]);

    // Завантаження типів сигналів
    const fetchSignalTypes = useCallback(async () => {
        const mockSignalTypes = [
            { id: 1, name: 'FPV дрон' },
            { id: 2, name: 'Крило (БПЛА)' },
            { id: 3, name: 'Mavic' },
        ];
        setSignalTypes(mockSignalTypes);
    }, []);

    // Завантаження користувачів
    const fetchUsers = useCallback(async () => {
        setUsersLoading(true);
        try {
            // Додаємо невелику затримку для уникнення race conditions
            await new Promise(resolve => setTimeout(resolve, 500));

            const data = await apiRequest('/api/v1/users/?size=100');
            setUsers(data);
        } catch (error) {
            console.error('Помилка завантаження користувачів:', error);
            // Mock дані користувачів
            setUsers([
                { id: 1, username: 'operator1', username_alias: 'Оператор 1' },
                { id: 2, username: 'admin', username_alias: 'Адміністратор' },
                { id: 3, username: 'analyst1', username_alias: 'Аналітик 1' }
            ]);
        } finally {
            setUsersLoading(false);
        }
    }, []);

    // Завантаження активних спостережень
    const fetchActiveElements = useCallback(async () => {
        if (!formData.post_id) return;

        try {
            const data = await apiRequest(`/api/v1/observations/?post_id=${formData.post_id}&status=active`);
            setActiveElements(data);
            console.log(data)
        } catch (error) {
            console.error('Помилка завантаження активних елементів:', error);
        }
    }, [formData.post_id]);

    // Завантаження власних записів
    const fetchUserRecords = useCallback(async () => {
        try {
            const data = await apiRequest('/api/v1/observations/');
            setUserRecords(data);
        } catch (error) {
            console.error('Помилка завантаження записів:', error);
            // Mock дані
            setUserRecords([]);
        }
    }, []);

    // Обробка завантаження файлів
    const handleFileUpload = async (event) => {
        const files = Array.from(event.target.files);

        for (const file of files) {
            const fileId = Date.now() + Math.random();

            // Перевірка типу файлу
            const allowedTypes = ['image/', 'video/'];
            const isAllowed = allowedTypes.some(type => file.type.startsWith(type));

            if (!isAllowed) {
                showToast(`Файл ${file.name} має непідтримуваний формат. Підтримуються: зображення, відео, аудіо.`, 'warning');
                continue;
            }

            // Перевірка розміру (макс 100MB для демонстрації)
            if (file.size > 100 * 1024 * 1024) {
                showToast(`Файл ${file.name} занадто великий. Максимальний розмір: 100MB`, 'warning');
                continue;
            }

            const fileData = {
                id: fileId,
                file: file,
                name: file.name,
                size: file.size,
                type: file.type,
                uploadProgress: 0
            };

            setFormData(prev => ({
                ...prev,
                files: [...prev.files, fileData]
            }));

            // Симуляція завантаження
            simulateFileUpload(fileId);
        }
    };

    // Симуляція прогресу завантаження
    const simulateFileUpload = async (fileId) => {
        for (let progress = 0; progress <= 100; progress += 10) {
            setUploadProgress(prev => ({
                ...prev,
                [fileId]: progress
            }));
            await new Promise(resolve => setTimeout(resolve, 100));
        }
    };

    // Видалення файлу
    const removeFile = (fileId) => {
        setFormData(prev => ({
            ...prev,
            files: prev.files.filter(file => file.id !== fileId)
        }));
        setUploadProgress(prev => {
            const newProgress = { ...prev };
            delete newProgress[fileId];
            return newProgress;
        });
    };

    // Ініціалізація даних
    const initializeData = async () => {
        setLoading(true);
        try {
            // Ініціалізуємо пусті масиви для уникнення помилок
            setPosts([]);
            setSignalTypes([]);
            setUsers([]);
            setActiveElements([]);
            setUserRecords([]);

            // Спочатку завантажуємо користувачів та основні дані
            await Promise.all([
                fetchPosts().catch(err => {
                    console.error('Failed to fetch posts:', err);
                    setPosts([]);
                }),
                fetchSignalTypes().catch(err => {
                    console.error('Failed to fetch signal types:', err);
                    setSignalTypes([]);
                }),
                fetchUsers().catch(err => {
                    console.error('Failed to fetch users:', err);
                    setUsers([]);
                }),
                fetchCurrentUser().catch(err => {
                    console.error('Failed to fetch current user:', err);
                    setCurrentUser(null);
                })
            ]);

            // Потім завантажуємо записи, коли користувачі вже доступні
            await fetchUserRecords().catch(err => {
                console.error('Failed to fetch user records:', err);
                setUserRecords([]);
            });
        } catch (error) {
            console.error('Initialization error:', error);
            setError('Помилка ініціалізації даних: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        // Перевіряємо чи є токен, якщо немає - показуємо кнопку логіну
        const token = getAuthToken();
        if (!token) {
            setLoading(false);
            return;
        }

        initializeData();
    }, []);

    // Завантаження активних елементів при зміні поста
    useEffect(() => {
        if (formData.post_id) {
            fetchActiveElements();
        }
    }, [formData.post_id, fetchActiveElements]);

    // Автооновлення кожну хвилину
    useEffect(() => {
        const interval = setInterval(fetchActiveElements, 30000);
        return () => clearInterval(interval);
    }, [fetchActiveElements]);

    // Оновлення часу кожну секунду
    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentTime(new Date()); }, 1000);
    return () => clearInterval(interval);
    }, []);

    // Автооновлення observed_at відключено - це поле має встановлюватися лише при створенні
    // useEffect(() => {
    //     const interval = setInterval(() => {
    //         setFormData(prev => ({
    //             ...prev,
    //             observed_at: getUkrainianTime()
    //         }));
    //     }, 5000); // оновлювати кожні 5 секунд
    //     return () => clearInterval(interval);
    // }, []);


    // Створення нового спостереження
    const handleSubmit = async () => {
        // Валідація
        console.log(formData)
        if (!formData.post_id) {
            showToast('Оберіть пост', 'warning');
            return;
        }

        if (!formData.signal_type_id) {
            showToast('Оберіть тип сигналу', 'warning');
            return;
        }

        if (!formData.frequency_min || !formData.frequency_max) {
            // alert('Вкажіть діапазон частот');
            showToast('Вкажіть діапазон частот', "error")
            return;
        }

        if (parseFloat(formData.frequency_min) >= parseFloat(formData.frequency_max)) {
            showToast('Мінімальна частота повинна бути менше максимальної', 'warning');
            return;
        }

        // Валідація відео частот (якщо задані)
        if (formData.video_frequency_min && formData.video_frequency_max) {
            if (parseFloat(formData.video_frequency_min) >= parseFloat(formData.video_frequency_max)) {
                showToast('Мінімальна відео частота повинна бути менше максимальної', 'warning');
                return;
            }
        }

        setIsSubmitting(true);

        try {
            // Підготовка даних згідно з ObservationCreate схемою
            const observationData = {
                post_id: parseInt(formData.post_id),
                signal_type_id: parseInt(formData.signal_type_id),
                frequency_min: parseFloat(formData.frequency_min),
                frequency_max: parseFloat(formData.frequency_max),
                video_frequency_min: formData.video_frequency_min ? parseFloat(formData.video_frequency_min) : null,
                video_frequency_max: formData.video_frequency_max ? parseFloat(formData.video_frequency_max) : null,
                observed_at: getUkrainianTime(),
                duration_seconds: formData.duration_seconds ? parseInt(formData.duration_seconds) : null,
                signal_strength: formData.signal_strength ? parseFloat(formData.signal_strength) : null,
                modulation_type_id: formData.modulation_type_id ? parseInt(formData.modulation_type_id) : null,
                comment: formData.comment.trim() || null,
                confidence_level: formData.confidence_level
            };

            // Спробуємо відправити до реального API
            try {
                const response = await apiRequest('/api/v1/observations/', {
                    method: 'POST',
                    body: JSON.stringify(observationData)
                });
                console.log('Спостереження створено через API:', response);

                // Якщо є файли, завантажуємо їх окремо (тут має бути endpoint для файлів)
                if (formData.files.length > 0) {
                    console.log('Файли для завантаження:', formData.files.map(f => f.name));
                    // TODO: Реалізувати завантаження файлів через API
                }

            } catch (apiError) {
                // Якщо API недоступний, емулюємо успішне створення
                console.log('API недоступний, емулюємо створення спостереження:', observationData);

                const newRecord = {
                    ...observationData,
                    id: Date.now(),
                    user_id: 1,
                    status: 'active',
                    created_at: observationData.observed_at, // Використовуємо той же час що й observed_at
                    updated_at: observationData.observed_at,
                    disappeared_at: null,
                    disappeared_by: null,
                    files: formData.files.map(f => ({ name: f.name, size: f.size, type: f.type }))
                };

                setUserRecords(prev => [newRecord, ...prev]);
            }

            showToast('Спостереження успішно зареєстровано!', 'success');

            // Очищення форми
            setFormData({
                post_id: formData.post_id,
                signal_type_id: 1,
                frequency_min: '',
                frequency_max: '',
                video_frequency_min: '',
                video_frequency_max: '',
                observed_at: getUkrainianTime(),
                duration_seconds: '',
                signal_strength: '',
                modulation_type_id: null,
                comment: '',
                confidence_level: 'medium',
                files: []
            });
            setUploadProgress({});

            // Оновлення списків
            fetchActiveElements();
            fetchUserRecords();

        } catch (error) {
            showToast('Помилка при створенні спостереження: ' + error.message, 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    // Перевірка доступності API сервера
    const checkServerHealth = async () => {
        try {
            const response = await apiRequest('/health', { method: 'GET' });
            console.log('Server health check passed:', response);
            return true;
        } catch (error) {
            console.error('Server health check failed:', error);
            // Якщо health endpoint не існує, спробуємо простіший запит
            try {
                const fallbackResponse = await fetch(`${API_BASE_URL}/api/v1/auth/me`, {
                    method: 'HEAD',  // HEAD request для мінімального навантаження
                    headers: {
                        'Authorization': `Bearer ${getAuthToken()}`
                    }
                });
                console.log('Fallback connectivity test:', fallbackResponse.status);
                return fallbackResponse.status < 500; // 4xx допустимо, але 5xx - ні
            } catch (fallbackError) {
                console.error('Fallback connectivity test failed:', fallbackError);
                return false;
            }
        }
    };

    // Позначення як зниклого
    const markAsDisappeared = async (observationId) => {
        try {
            console.log('Starting markAsDisappeared for observation ID:', observationId);
            console.log('Current API_BASE_URL:', API_BASE_URL);
            console.log('Auth token present:', !!getAuthToken());

            // Валідація observation ID
            if (!observationId || isNaN(parseInt(observationId))) {
                throw new Error(`Invalid observation ID: ${observationId}`);
            }

            // Знаходимо спостереження щоб перевірити його час
            const element = activeElements.find(el => el.id === observationId);
            if (!element) {
                throw new Error(`Observation with ID ${observationId} not found in active elements`);
            }

            // Правильна робота з українським часом
            const observedTime = element ?
                new Date(new Intl.DateTimeFormat('sv-SE', {
                    timeZone: 'Europe/Kyiv',
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit'
                }).format(new Date(element.observed_at)) + 'Z') :
                new Date(new Intl.DateTimeFormat('sv-SE', {
                    timeZone: 'Europe/Kyiv',
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit'
                }).format(new Date()) + 'Z');

            const currentTime = new Date(new Intl.DateTimeFormat('sv-SE', {
                timeZone: 'Europe/Kyiv',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            }).format(new Date()) + 'Z');

            // Використовуємо максимум між поточним часом і часом спостереження + 1 секунда
            const disappearedTime = new Date(Math.max(currentTime.getTime(), observedTime.getTime() + 1000));

            const disappearedData = {
                disappeared_at: disappearedTime.toISOString()
            };

            try {
                console.log('Sending markAsDisappeared request:', {
                    observationId,
                    disappearedData,
                    endpoint: `/api/v1/observations/${observationId}/disappeared`,
                    apiBaseUrl: API_BASE_URL
                });

                // Try direct fetch first to bypass any wrapper issues
                const directUrl = `${API_BASE_URL}/api/v1/observations/${observationId}/disappeared`;
                const token = getAuthToken();

                console.log('Making direct fetch to:', directUrl);
                console.log('Request body:', JSON.stringify(disappearedData));

                const directResponse = await fetch(directUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        ...(token && { 'Authorization': `Bearer ${token}` })
                    },
                    body: JSON.stringify(disappearedData)
                });

                if (!directResponse.ok) {
                    const errorText = await directResponse.text();
                    console.error('Direct fetch error:', {
                        status: directResponse.status,
                        statusText: directResponse.statusText,
                        body: errorText
                    });
                    throw new Error(`HTTP ${directResponse.status}: ${errorText}`);
                }

                const response = await directResponse.json();
                console.log('Спостереження позначено як зникле через API:', response);

                showToast('Спостереження позначено як зникле!', 'success');

                // Видаляємо з активних спостережень
                setActiveElements(prev => prev.filter(el => el.id !== observationId));

                // Оновлюємо список записів користувача
                fetchUserRecords();

            } catch (apiError) {
                console.error('API Error:', apiError);
            }

        } catch (error) {
            console.error('Помилка при позначенні як зниклого:', error);
            showToast('Помилка при позначенні як зниклого: ' + error.message, 'error');
        }
    };
    const startEditing = (element) => {
        setEditingElement(element.id);
        setEditFormData({
            frequency_min: element.frequency_min,
            frequency_max: element.frequency_max,
            video_frequency_min: element.video_frequency_min || '',
            video_frequency_max: element.video_frequency_max || '',
            confidence_level: element.confidence_level || 'medium',
            comment: element.comment || '',
            duration_seconds: element.duration_seconds || ''
        });
    };

    const cancelEditing = () => {
        setEditingElement(null);
        setEditFormData({});
    };

    const saveEditing = async (elementId) => {
        try {
            // Валідація основних частот
            if (!editFormData.frequency_min || !editFormData.frequency_max) {
                showToast('Заповніть всі поля частот', 'error');
                return;
            }

            if (parseFloat(editFormData.frequency_min) >= parseFloat(editFormData.frequency_max)) {
                showToast('Мінімальна частота повинна бути менше максимальної', 'error');
                return;
            }

            // Валідація відео частот (якщо задані)
            if (editFormData.video_frequency_min && editFormData.video_frequency_max) {
                if (parseFloat(editFormData.video_frequency_min) >= parseFloat(editFormData.video_frequency_max)) {
                    showToast('Мінімальна відео частота повинна бути менше максимальної', 'error');
                    return;
                }
            }

            // Підготовка даних згідно з ObservationUpdate схемою
            const updateData = {
                frequency_min: parseFloat(editFormData.frequency_min),
                frequency_max: parseFloat(editFormData.frequency_max),
                confidence_level: editFormData.confidence_level || null
            };

            // Додаємо відео частоти якщо вони задані
            if (editFormData.video_frequency_min && editFormData.video_frequency_max) {
                updateData.video_frequency_min = parseFloat(editFormData.video_frequency_min);
                updateData.video_frequency_max = parseFloat(editFormData.video_frequency_max);
            }

            // Додаємо коментар якщо заданий
            if (editFormData.comment !== undefined) {
                updateData.comment = editFormData.comment.trim() || null;
            }

            // Додаємо тривалість якщо задана
            if (editFormData.duration_seconds) {
                updateData.duration_seconds = parseInt(editFormData.duration_seconds);
            }

            try {
                // Використовуємо новий PUT endpoint згідно з OpenAPI
                const response = await apiRequest(`/api/v1/observations/${elementId}`, {
                    method: 'PUT',
                    body: JSON.stringify(updateData)
                });

                console.log('Спостереження оновлено через API:', response);
                showToast('Спостереження оновлено!', 'success');

                setEditingElement(null);
                setEditFormData({});

                // Оновлюємо список активних спостережень
                if (formData.post_id) {
                    fetchActiveElements();
                }

            } catch (apiError) {
                console.log('API недоступний, емулюємо оновлення локально:', updateData);

                // Емуляція для локального тестування
                setActiveElements(prev => prev.map(el =>
                    el.id === elementId ? { ...el, ...updateData, updated_at: new Date().toISOString() } : el
                ));

                showToast('Спостереження оновлено (локально)!', 'success');
                setEditingElement(null);
                setEditFormData({});
            }

        } catch (error) {
            console.error('Помилка при оновленні спостереження:', error);
            showToast('Помилка при оновленні: ' + error.message, 'error');
        }
    };



    // Допоміжні функції
    const getSignalTypeName = (id) => {
        if (!Array.isArray(signalTypes) || !id) return 'Невідомий тип';
        const type = signalTypes.find(t => t.id === id);
        return type ? type.name : 'Невідомий тип';
    };

    const getPostName = (id) => {
        if (!Array.isArray(posts) || !id) return 'Невідомий пост';
        const post = posts.find(p => p.id === id);
        return post ? post.name : 'Невідомий пост';
    };

    const getUsernameById = (userId) => {
        if (usersLoading) {
            return 'Завантаження...';
        }
        if (!users || users.length === 0) {
            return `Користувач ${userId}`;
        }
        const user = users.find(u => u.id === userId);
        return user ? user.username_alias : `Користувач ${userId}`;
    };

    const formatDate = (dateString) => {
        if (!dateString) return 'Невідома дата';
        try {
            return new Date(dateString).toLocaleString('uk-UA');
        } catch (error) {
            console.error('Error formatting date:', error);
            return 'Невідома дата';
        }
    };

    const calculateActiveTime = (observedAt) => {
        if (!observedAt) return 'Невідомо';
        try {
            const observedTime = new Date(observedAt);
            const now = new Date();
            const diffMs = now - observedTime;

            const seconds = Math.floor(diffMs / 1000);
            const minutes = Math.floor(diffMs / (1000 * 60));
            const hours = Math.floor(minutes / 60);
            const days = Math.floor(hours / 24);

            if (days > 0) {
                return `${days}д ${hours % 24}год ${minutes % 60}хв`;
            } else if (hours > 0) {
                return `${hours}год ${minutes % 60}хв`;
            } else if (minutes > 0) {
                return `${minutes}хв`;
            } else if (seconds > 0) {
                return `${seconds}с}`
            }
            else {
                return 'Щойно';
            }
        } catch (error) {
            console.error('Error calculating active time:', error);
            return 'Невідомо';
        }
    };

    const calculateDuration = (startTime, endTime) => {
        if (!startTime) return 'Невідомо';
        try {
            const start = new Date(startTime);
            const end = endTime ?
                new Date(endTime) :
                new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Kyiv' }));


            // Автоматично вибираємо правильний порядок дат
            const earlierTime = start <= end ? start : end;
            const laterTime = start <= end ? end : start;
            const diffMs = laterTime - earlierTime;

            // Тихо виправляємо порядок дат без логування
            // (попередження відключено щоб не спамити консоль)
            const seconds = Math.floor(diffMs / 1000);
            const minutes = Math.floor(diffMs / (1000 * 60));
            const hours = Math.floor(minutes / 60);
            const days = Math.floor(hours / 24);

            if (days > 0) {
                return `${days}д ${hours % 24}год`;
            } else if (hours > 0) {
                return `${hours}год ${minutes % 60}хв`;
            } else if (minutes > 0) {
                return `${minutes}хв`;
            } else if (seconds > 0) {
              return `${seconds}с`
            } else {
                return '0хв';
            }
        } catch (error) {
            console.error('Error calculating duration:', error);
            return 'Невідомо';
        }
    };

    const getTypeColor = (signalTypeId) => {
        const colors = {
            1: 'bg-red-500/20 border-red-500 text-red-300',
            2: 'bg-orange-500/20 border-orange-500 text-orange-300',
            3: 'bg-yellow-500/20 border-yellow-500 text-yellow-300',
            4: 'bg-purple-500/20 border-purple-500 text-purple-300'
        };
        return colors[signalTypeId] || 'bg-gray-500/20 border-gray-500 text-gray-300';
    };

    const formatFileSize = (bytes) => {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    // Якщо немає токену - показуємо екран завантаження
    if (!token && !loading) {
        return (
            <div className="min-h-screen bg-gray-900 flex items-center justify-center">
                <div className="bg-gray-800 border border-gray-600 rounded-lg p-8 w-full max-w-md mx-4">
                    <div className="text-center mb-6">
                        <Shield className="w-16 h-16 text-green-400 mx-auto mb-4" />
                        <h1 className="text-2xl font-bold text-white mb-2">
                            Система моніторингу
                        </h1>
                        <p className="text-gray-400">
                            Виконується вхід до системи...
                        </p>
                    </div>

                    <div className="space-y-4">
                        <div className="p-4 bg-gray-700 rounded-lg">
                            <p className="text-sm text-gray-300 mb-2">API адреса:</p>
                            <p className="text-xs text-gray-400 break-all">{API_BASE_URL}</p>
                        </div>

                        <div className="flex items-center justify-center py-4">
                            <div className="w-8 h-8 border-2 border-green-400 border-t-transparent rounded-full animate-spin"></div>
                            <span className="ml-3 text-green-400">Автентифікація...</span>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-900 flex items-center justify-center">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-green-500/30 border-t-green-500 rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-white">Завантаження...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen bg-gray-900 flex items-center justify-center">
                <div className="text-center">
                    <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-4" />
                    <p className="text-white mb-4">{error}</p>
                    <button
                        onClick={() => window.location.reload()}
                        className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                    >
                        Перезавантажити
                    </button>
                </div>
            </div>
        );
    }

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

            <div className="relative z-10 max-w-7xl mx-auto space-y-8">
                {/* Header */}
                <div className="text-center">
                    <div className="flex items-center justify-center gap-4 mb-4">
                        <Shield className="w-10 h-10 text-green-400" />
                        <div>
                            <h1 className="text-3xl font-bold text-white">
                                Система моніторингу радіосигналів
                            </h1>
                            <div className="flex items-center justify-center gap-4 mt-2">
                                <span className={`px-2 py-1 text-xs rounded ${token ? 'bg-green-600 text-white' : 'bg-red-600 text-white'}`}>
                                    {token ? 'Авторизовано' : 'Не авторизовано'}
                                </span>
                                {currentUser && (
                                    <>
                                        <span className="px-2 py-1 bg-blue-600 text-white text-xs rounded">
                                            {currentUser.username_alias || currentUser.username}
                                        </span>
                                        {currentUser.post_id && (
                                            <span className="px-2 py-1 bg-purple-600 text-white text-xs rounded">
                                                Пост: {getPostName(currentUser.post_id)}
                                            </span>
                                        )}
                                    </>
                                )}
                                <button
                                    onClick={() => {
                                        localStorage.removeItem('access_token');
                                        localStorage.removeItem('refresh_token');
                                        window.location.reload();
                                    }}
                                    className="px-2 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700"
                                >
                                    Вийти
                                </button>
                            </div>
                        </div>
                        <Target className="w-10 h-10 text-green-400" />
                    </div>
                    <div className="flex justify-center gap-6 text-sm text-gray-400">
                        <span>Статус: Активний</span>
                        <span>Час: {currentTime.toLocaleString('uk-UA')}</span>
                        {formData.post_id && (
                            <span>Пост: {getPostName(formData.post_id)}</span>
                        )}
                    </div>
                </div>

                <div className="flex flex-col lg:grid lg:grid-cols-2 gap-8">
                    {/* Форма реєстрації спостереження - на мобільних буде другою */}
                    <div className="bg-gray-800 border border-gray-600 rounded-lg p-6 order-2 lg:order-1">
                        <h2 className="text-xl font-bold text-green-400 mb-6 flex items-center gap-2">
                            <Radio className="w-6 h-6" />
                            Форма реєстрації спостереження
                        </h2>

                        {/* Інформація про пост користувача */}
                        {currentUser && currentUser.post_id && (
                            <div className="mb-4 p-3 bg-purple-900/30 border border-purple-600 rounded-lg">
                                <div className="flex items-center gap-2 text-purple-300 text-sm">
                                    <MapPin className="w-4 h-4" />
                                    <span>Пост спостереження: <strong>{getPostName(currentUser.post_id)}</strong></span>
                                </div>
                            </div>
                        )}

                        <div className="space-y-4">
                            {/* Тип сигналу */}
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Тип сигналу *
                                </label>
                                <select
                                    value={formData.signal_type_id || 1}
                                    onChange={(e) => setFormData(prev => ({
                                        ...prev,
                                        signal_type_id: parseInt(e.target.value) || 1
                                    }))}
                                    className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                    required
                                >
                                    {Array.isArray(signalTypes) && signalTypes.length > 0 ? (
                                        signalTypes.map(type => (
                                            <option key={type.id} value={type.id} className="bg-gray-700">
                                                {type.name}
                                            </option>
                                        ))
                                    ) : (
                                        <option value={1}>Завантаження типів сигналів...</option>
                                    )}
                                </select>
                            </div>

                            {/* Діапазон частот */}
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Діапазон частот (МГц) *
                                </label>
                                <div className="grid grid-cols-2 gap-3">
                                    <input
                                        type="number"
                                        step="0.001"
                                        placeholder="Від (МГц)"
                                        value={formData.frequency_min}
                                        onChange={(e) => setFormData(prev => ({ ...prev, frequency_min: e.target.value }))}
                                        className="px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                        required
                                    />
                                    <input
                                        type="number"
                                        step="0.001"
                                        placeholder="До (МГц)"
                                        value={formData.frequency_max}
                                        onChange={(e) => setFormData(prev => ({ ...prev, frequency_max: e.target.value }))}
                                        className="px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                        required
                                    />
                                </div>
                                {formData.frequency_min && formData.frequency_max && (
                                    <div className="mt-2 text-sm text-gray-400">
                                        Ширина діапазону: {(parseFloat(formData.frequency_max) - parseFloat(formData.frequency_min)).toFixed(3)} МГц
                                    </div>
                                )}
                            </div>

                            {/* Відео частота (опціонально) */}
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Відео частота (МГц) <span className="text-gray-500 text-xs">- опціонально</span>
                                </label>
                                <div className="grid grid-cols-2 gap-3">
                                    <input
                                        type="number"
                                        step="0.001"
                                        placeholder="Від (МГц)"
                                        value={formData.video_frequency_min}
                                        onChange={(e) => setFormData(prev => ({ ...prev, video_frequency_min: e.target.value }))}
                                        className="px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                    />
                                    <input
                                        type="number"
                                        step="0.001"
                                        placeholder="До (МГц)"
                                        value={formData.video_frequency_max}
                                        onChange={(e) => setFormData(prev => ({ ...prev, video_frequency_max: e.target.value }))}
                                        className="px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                    />
                                </div>
                                {formData.video_frequency_min && formData.video_frequency_max && (
                                    <div className="mt-2 text-sm text-gray-400">
                                        Ширина відео діапазону: {(parseFloat(formData.video_frequency_max) - parseFloat(formData.video_frequency_min)).toFixed(3)} МГц
                                    </div>
                                )}
                            </div>

                            {/*/!* Час спостереження та додаткові параметри *!/*/}
                            {/*<div className="grid grid-cols-2 gap-3">*/}
                            {/*    <div>*/}
                            {/*        <label className="block text-sm font-medium text-gray-300 mb-2">*/}
                            {/*            Час спостереження **/}
                            {/*        </label>*/}
                            {/*        <input*/}
                            {/*            type="datetime-local"*/}
                            {/*            value={formData.observed_at}*/}
                            {/*            onChange={(e) => setFormData(prev => ({ ...prev, observed_at: e.target.value }))}*/}
                            {/*            className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-green-500 focus:border-green-500"*/}
                            {/*            required*/}
                            {/*        />*/}
                            {/*    </div>*/}
                            {/*    <div>*/}
                            {/*        <label className="block text-sm font-medium text-gray-300 mb-2">*/}
                            {/*            Тривалість (сек)*/}
                            {/*        </label>*/}
                            {/*        <input*/}
                            {/*            type="number"*/}
                            {/*            min="0"*/}
                            {/*            placeholder="Секунди"*/}
                            {/*            value={formData.duration_seconds}*/}
                            {/*            onChange={(e) => setFormData(prev => ({ ...prev, duration_seconds: e.target.value }))}*/}
                            {/*            className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-green-500 focus:border-green-500"*/}
                            {/*        />*/}
                            {/*    </div>*/}
                            {/*</div>*/}

                            {/* Сила сигналу та рівень впевненості */}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">
                                        Рівень впевненості
                                    </label>
                                    <select
                                        value={formData.confidence_level}
                                        onChange={(e) => setFormData(prev => ({ ...prev, confidence_level: e.target.value }))}
                                        className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                    >
                                        <option value="low" className="bg-gray-700">Низький</option>
                                        <option value="medium" className="bg-gray-700">Середній</option>
                                        <option value="high" className="bg-gray-700">Високий</option>
                                    </select>
                                </div>
                            </div>

                            {/* Завантаження файлів */}
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Прикріпити файли (фото/відео)
                                </label>
                                <div className="border-2 border-dashed border-gray-600 rounded-lg p-6 text-center hover:border-green-500 transition-colors">
                                    <Upload className="w-8 h-8 mx-auto text-gray-400 mb-2" />
                                    <p className="text-sm text-gray-400 mb-2">
                                        Завантажте зображення або відео
                                    </p>
                                    <p className="text-xs text-gray-500 mb-3">
                                        Підтримувані формати: JPG, PNG, MP4, AVI, MOV, WAV, MP3
                                    </p>
                                    <input
                                        type="file"
                                        multiple
                                        accept="image/*,video/*,audio/*"
                                        onChange={handleFileUpload}
                                        className="hidden"
                                        id="file-upload"
                                    />
                                    <label
                                        htmlFor="file-upload"
                                        className="inline-block px-4 py-2 bg-green-600 text-white rounded-lg cursor-pointer hover:bg-green-700 transition-colors"
                                    >
                                        Обрати файли
                                    </label>
                                </div>

                                {/* Список завантажених файлів */}
                                {formData.files.length > 0 && (
                                    <div className="mt-4 space-y-3">
                                        {formData.files.map((file) => (
                                            <div key={file.id} className="bg-gray-700 rounded-lg p-4">
                                                <div className="flex items-center justify-between mb-2">
                                                    <div className="flex-1">
                                                        <p className="text-white text-sm font-medium">{file.name}</p>
                                                        <p className="text-gray-400 text-xs">
                                                            {formatFileSize(file.size)} • {file.type}
                                                        </p>
                                                    </div>
                                                    <button
                                                        onClick={() => removeFile(file.id)}
                                                        className="text-red-400 hover:text-red-300 p-1"
                                                    >
                                                        <X className="w-4 h-4" />
                                                    </button>
                                                </div>

                                                {/* Прогрес-бар */}
                                                {uploadProgress[file.id] !== undefined && uploadProgress[file.id] < 100 && (
                                                    <div className="w-full bg-gray-600 rounded-full h-2">
                                                        <div
                                                            className="bg-green-500 h-2 rounded-full transition-all duration-300"
                                                            style={{ width: `${uploadProgress[file.id] || 0}%` }}
                                                        ></div>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Коментар */}
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Коментар ({formData.comment.length}/1000 символів)
                                </label>
                                <textarea
                                    value={formData.comment}
                                    onChange={(e) => {
                                        if (e.target.value.length <= 1000) {
                                            setFormData(prev => ({ ...prev, comment: e.target.value }));
                                        }
                                    }}
                                    rows={4}
                                    className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-green-500 focus:border-green-500 resize-none"
                                    placeholder="Детальний опис спостереження..."
                                />
                            </div>

                            {/* Кнопка відправки */}
                            <button
                                onClick={handleSubmit}
                                disabled={isSubmitting}
                                className="w-full py-3 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {isSubmitting ? (
                                    <>
                                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        Створення спостереження...
                                    </>
                                ) : (
                                    <>
                                        <Zap className="w-5 h-5" />
                                        Створити спостереження
                                    </>
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Активні спостереження - на мобільних буде першою */}
                    <div className="bg-gray-800 border border-gray-600 rounded-lg p-6 order-1 lg:order-2">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-orange-400 flex items-center gap-2">
                                <Activity className="w-6 h-6" />
                                Активні спостереження
                            </h2>
                            <div className="text-sm text-gray-400 flex items-center gap-2">
                                <Clock className="w-4 h-4" />
                                Оновлено: {new Date().toLocaleTimeString('uk-UA')}
                            </div>
                        </div>

                        <div className="space-y-4 max-h-[calc(100vh-300px)] overflow-y-auto">
                            {!activeElements || activeElements.length === 0 ? (
                                <div className="text-center py-8 text-gray-400">
                                    <AlertTriangle className="w-12 h-12 mx-auto mb-3 text-gray-500" />
                                    Активних спостережень не знайдено
                                </div>
                            ) : (
                                Array.isArray(activeElements) && activeElements.map(element => (
                                    <div key={element.id} className={`border rounded-lg p-4 ${getTypeColor(element.signal_type_id)}`}>
                                        <div className="flex justify-between items-start mb-3">
                                            <div>
                                                <p className="text-white font-medium">{getSignalTypeName(element.signal_type_id)}</p>
                                                <p className="text-gray-300 text-sm">{getPostName(element.post_id)}</p>
                                                <p className="text-blue-400 text-xs">
                                                    Створено: {usersLoading ? (
                                                        <span className="inline-flex items-center gap-1">
                                                            <div className="w-3 h-3 border border-blue-400/30 border-t-blue-400 rounded-full animate-spin"></div>
                                                            Завантаження...
                                                        </span>
                                                    ) : getUsernameById(element.user_id)}
                                                </p>
                                            </div>
                                            <div className="flex gap-2">
                                                {editingElement === element.id ? (
                                                    <>
                                                        <button
                                                            onClick={() => saveEditing(element.id)}
                                                            className="px-3 py-1 bg-green-600 hover:bg-green-700 text-white text-xs rounded transition-colors flex items-center gap-1"
                                                        >
                                                            <Check className="w-3 h-3" />
                                                            Зберегти
                                                        </button>
                                                        <button
                                                            onClick={cancelEditing}
                                                            className="px-3 py-1 bg-gray-600 hover:bg-gray-700 text-white text-xs rounded transition-colors"
                                                        >
                                                            Скасувати
                                                        </button>
                                                    </>
                                                ) : (
                                                    <>
                                                        <button
                                                            onClick={() => startEditing(element)}
                                                            className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs rounded transition-colors flex items-center gap-1"
                                                        >
                                                            <Edit3 className="w-3 h-3" />
                                                            Редагувати
                                                        </button>
                                                        <button
                                                            onClick={() => markAsDisappeared(element.id)}
                                                            className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-xs rounded transition-colors"
                                                        >
                                                            Зник
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </div>

                                        {editingElement === element.id ? (
                                            // Форма редагування
                                            <div className="space-y-3">
                                                {/* Основні частоти */}
                                                <div>
                                                    <label className="block text-xs text-gray-300 mb-1">Основні частоти (МГц)</label>
                                                    <div className="grid grid-cols-2 gap-2">
                                                        <input
                                                            type="number"
                                                            step="0.001"
                                                            placeholder="Від"
                                                            value={editFormData.frequency_min || ''}
                                                            onChange={(e) => setEditFormData(prev => ({ ...prev, frequency_min: e.target.value }))}
                                                            className="w-full px-2 py-1 text-xs bg-gray-600 border border-gray-500 rounded text-white"
                                                        />
                                                        <input
                                                            type="number"
                                                            step="0.001"
                                                            placeholder="До"
                                                            value={editFormData.frequency_max || ''}
                                                            onChange={(e) => setEditFormData(prev => ({ ...prev, frequency_max: e.target.value }))}
                                                            className="w-full px-2 py-1 text-xs bg-gray-600 border border-gray-500 rounded text-white"
                                                        />
                                                    </div>
                                                </div>

                                                {/* Відео частоти */}
                                                <div>
                                                    <label className="block text-xs text-gray-300 mb-1">Відео частоти (МГц)</label>
                                                    <div className="grid grid-cols-2 gap-2">
                                                        <input
                                                            type="number"
                                                            step="0.001"
                                                            placeholder="Від"
                                                            value={editFormData.video_frequency_min || ''}
                                                            onChange={(e) => setEditFormData(prev => ({ ...prev, video_frequency_min: e.target.value }))}
                                                            className="w-full px-2 py-1 text-xs bg-gray-600 border border-gray-500 rounded text-white"
                                                        />
                                                        <input
                                                            type="number"
                                                            step="0.001"
                                                            placeholder="До"
                                                            value={editFormData.video_frequency_max || ''}
                                                            onChange={(e) => setEditFormData(prev => ({ ...prev, video_frequency_max: e.target.value }))}
                                                            className="w-full px-2 py-1 text-xs bg-gray-600 border border-gray-500 rounded text-white"
                                                        />
                                                    </div>
                                                </div>

                                                {/* Тривалість та рівень впевненості */}
                                                <div className="grid grid-cols-2 gap-3">
                                                    <div>
                                                        <label className="block text-xs text-gray-300 mb-1">Тривалість (сек)</label>
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            placeholder="Секунди"
                                                            value={editFormData.duration_seconds || ''}
                                                            onChange={(e) => setEditFormData(prev => ({ ...prev, duration_seconds: e.target.value }))}
                                                            className="w-full px-2 py-1 text-xs bg-gray-600 border border-gray-500 rounded text-white"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs text-gray-300 mb-1">Рівень впевненості</label>
                                                        <select
                                                            value={editFormData.confidence_level || 'medium'}
                                                            onChange={(e) => setEditFormData(prev => ({ ...prev, confidence_level: e.target.value }))}
                                                            className="w-full px-2 py-1 text-xs bg-gray-600 border border-gray-500 rounded text-white"
                                                        >
                                                            <option value="low">Низький</option>
                                                            <option value="medium">Середній</option>
                                                            <option value="high">Високий</option>
                                                        </select>
                                                    </div>
                                                </div>

                                                {/* Коментар */}
                                                <div>
                                                    <label className="block text-xs text-gray-300 mb-1">Коментар</label>
                                                    <textarea
                                                        placeholder="Додаткова інформація..."
                                                        value={editFormData.comment || ''}
                                                        onChange={(e) => setEditFormData(prev => ({ ...prev, comment: e.target.value }))}
                                                        rows="2"
                                                        className="w-full px-2 py-1 text-xs bg-gray-600 border border-gray-500 rounded text-white resize-none"
                                                    />
                                                </div>
                                            </div>
                                        ) : (
                                            // Звичайне відображення
                                            <>
                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                                                    <div>
                                                        <span className="text-gray-300">Частота:</span>
                                                        <p className="text-white font-medium">
                                                            {element.frequency_min}-{element.frequency_max} МГц
                                                        </p>
                                                        {element.video_frequency_min && element.video_frequency_max && (
                                                            <p className="text-blue-300 text-xs">
                                                                Відео: {element.video_frequency_min}-{element.video_frequency_max} МГц
                                                            </p>
                                                        )}
                                                    </div>
                                                    <div>
                                                        <span className="text-gray-300">Час створення:</span>
                                                        <p className="text-white font-medium">
                                                            {formatDate(element.observed_at)}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <span className="text-gray-300">Активність:</span>
                                                        <p className="text-white font-medium">
                                                            <ActiveTimer observedAt={element.observed_at} />
                                                        </p>
                                                    </div>
                                                </div>

                                                {element.comment && (
                                                    <div className="mt-3 text-sm">
                                                        <span className="text-gray-300">Коментар:</span>
                                                        <p className="text-gray-200">{element.comment}</p>
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Мої спостереження - на мобільних буде третьою */}
                    <div className="bg-gray-800 border border-gray-600 rounded-lg p-6 order-3 lg:col-span-2">
                        <h2 className="text-xl font-bold text-blue-400 mb-6 flex items-center gap-2">
                            <Eye className="w-6 h-6" />
                            Мої спостереження
                        </h2>

                        <div className="space-y-4">
                            {!Array.isArray(userRecords) || userRecords.length === 0 ? (
                                <div className="text-center py-8 text-gray-400">
                                    <FileText className="w-12 h-12 mx-auto mb-3 text-gray-500" />
                                    У вас поки немає спостережень
                                </div>
                            ) : (
                                userRecords.map(record => (
                                <div key={record.id} className="bg-gray-700 rounded-lg p-4">
                                    <div className="flex justify-between items-start mb-3">
                                        <div>
                                            <p className="text-white font-medium">{getSignalTypeName(record.signal_type_id)}</p>
                                            <p className="text-gray-400 text-sm">{formatDate(record.created_at)}</p>
                                            <p className="text-gray-500 text-xs">{getPostName(record.post_id)}</p>
                                            <p className="text-blue-400 text-xs">
                                                Створено: {usersLoading ? (
                                                    <span className="inline-flex items-center gap-1">
                                                        <div className="w-3 h-3 border border-blue-400/30 border-t-blue-400 rounded-full animate-spin"></div>
                                                        Завантаження...
                                                    </span>
                                                ) : getUsernameById(record.user_id)}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm mb-3">
                                        <div>
                                            <span className="text-gray-400">Частота:</span>
                                            <p className="text-white">{record.frequency_min}-{record.frequency_max} МГц</p>
                                            {record.video_frequency_min && record.video_frequency_max && (
                                                <p className="text-blue-300 text-xs">
                                                    Відео: {record.video_frequency_min}-{record.video_frequency_max} МГц
                                                </p>
                                            )}
                                        </div>
                                        <div>
                                            <span className="text-gray-400">Статус:</span>
                                            <p className="text-white capitalize">{statusText[record.status]}</p>
                                        </div>
                                        <div>
                                            <span className="text-gray-400">Тривалість:</span>
                                            <p className="text-white">{calculateDuration(record.observed_at, record.disappeared_at)}</p>
                                        </div>
                                        {record.signal_strength && (
                                            <div>
                                                <span className="text-gray-400">Сила:</span>
                                                <p className="text-white">{record.signal_strength} дБм</p>
                                            </div>
                                        )}
                                    </div>

                                    {/* Прикріплені файли */}
                                    {record.files && record.files.length > 0 && (
                                        <div className="mb-3">
                                            <span className="text-gray-400 text-sm block mb-2">Прикріплені файли:</span>
                                            <div className="space-y-1">
                                                {record.files.map((file, index) => (
                                                    <div key={index} className="flex items-center justify-between bg-gray-600 rounded p-2">
                                                        <div className="flex items-center gap-2">
                                                            <FileText className="w-4 h-4 text-blue-400" />
                                                            <span className="text-white text-sm">{file.name}</span>
                                                        </div>
                                                        <span className="text-gray-400 text-xs">{formatFileSize(file.size)}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {record.comment && (
                                        <div className="text-sm">
                                            <span className="text-gray-400">Коментар:</span>
                                            <p className="text-gray-200 mt-1 bg-gray-600 p-3 rounded">
                                                {record.comment}
                                            </p>
                                        </div>
                                    )}
                                </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </div>
            {/* Toast notifications */}
            {toast && (
                <Toast
                    message={toast.message}
                    type={toast.type}
                    onClose={closeToast}
                    duration={3000}
                />
            )}

        </div>
    );
};

export default UserPage;