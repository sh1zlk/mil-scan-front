import React, { useState } from 'react';
import { Upload, FileText, CheckCircle, AlertCircle, X, User, MapPin, Shield, Key } from 'lucide-react';

const CertificateUploadModal = ({ isOpen, onClose, posts, roles, onUserCreated, isLoading }) => {
    const [certificateFile, setCertificateFile] = useState(null);
    const [extractedData, setExtractedData] = useState(null);
    const [isProcessing, setIsProcessing] = useState(false);
    const [error, setError] = useState(null);
    const [selectedPost, setSelectedPost] = useState('');
    const [selectedRole, setSelectedRole] = useState('');

    const resetForm = () => {
        setCertificateFile(null);
        setExtractedData(null);
        setError(null);
        setSelectedPost('');
        setSelectedRole('');
    };

    const handleClose = () => {
        if (!isProcessing) {
            resetForm();
            onClose();
        }
    };

    const handleFileUpload = (event) => {
        const file = event.target.files[0];
        if (file) {
            // Перевірка типу файлу
            const validTypes = ['.pem', '.crt', '.cer', '.der', '.p12', '.pfx'];
            const fileExtension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));

            if (!validTypes.includes(fileExtension)) {
                setError('Неправильний формат сертифіката. Допустимі формати: .pem, .crt, .cer, .der, .p12, .pfx');
                return;
            }

            setCertificateFile(file);
            setError(null);

            // Симуляція розпакування даних з сертифіката
            processCertificate(file);
        }
    };

    const processCertificate = async (file) => {
        setIsProcessing(true);
        setError(null);

        try {
            // Симуляція обробки сертифіката
            // В реальному додатку тут буде запит до backend для розпакування сертифіката
            await new Promise(resolve => setTimeout(resolve, 1500));

            // Симуляція даних, які ми отримуємо з сертифіката
            const mockCertData = {
                ssl_verify: 'SUCCESS',
                ssl_dn: `CN=${file.name.replace(/\.[^/.]+$/, '')}`,
                ssl_cn: file.name.replace(/\.[^/.]+$/, ''),
                ssl_fingerprint: '50cc615219b5e4b9adb647ac16509ad7ae5cea82',
                ssl_serial: '7149D5B4BB186BDD281C33B64D8E85852A6374AD',
                ssl_issuer: 'CN=TestCert,O=Internet Widgits Pty Ltd,L=Kiyv,ST=Kiyv,C=UA'
            };

            setExtractedData(mockCertData);
        } catch (err) {
            setError('Не вдалося обробити сертифікат. Перевірте формат файлу.');
            console.error('Certificate processing error:', err);
        } finally {
            setIsProcessing(false);
        }
    };

    const handleCreateUser = async () => {
        if (!extractedData) return;

        if (!selectedRole) {
            setError('Будь ласка, оберіть роль для користувача');
            return;
        }

        setIsProcessing(true);
        setError(null);

        try {
            // Формуємо дані для створення користувача
            const userData = {
                username: extractedData.ssl_cn,
                username_alias: extractedData.ssl_cn,
                pki_certificate_cn: extractedData.ssl_cn,
                pki_certificate_serial: extractedData.ssl_serial,
                pki_certificate_fingerprint: extractedData.ssl_fingerprint,
                post_id: selectedPost || null,
                role_id: selectedRole
            };

            await onUserCreated(userData);
            resetForm();
            onClose();
        } catch (err) {
            setError('Не вдалося створити користувача. ' + (err.message || ''));
            console.error('User creation error:', err);
        } finally {
            setIsProcessing(false);
        }
    };

    const getPostName = (postId) => {
        if (!postId) return 'Не вказано';
        const post = posts.find(p => p.id === postId);
        return post ? post.name : 'Невідомий пост';
    };

    const getRoleName = (roleId) => {
        if (!roleId) return 'Не вказано';
        const role = roles.find(r => r.id === roleId);
        return role ? role.display_name : 'Невідома роль';
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-gray-800 rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="flex justify-between items-center mb-6">
                    <div className="flex items-center space-x-3">
                        <Shield className="w-6 h-6 text-green-400" />
                        <h2 className="text-xl font-bold text-white">Створення користувача з SSL сертифіката</h2>
                    </div>
                    <button
                        onClick={handleClose}
                        disabled={isProcessing}
                        className="text-gray-400 hover:text-white transition-colors disabled:opacity-50"
                    >
                        <X className="w-6 h-6" />
                    </button>
                </div>

                {/* Upload Area */}
                {!extractedData ? (
                    <div className="space-y-4">
                        <div className="border-2 border-dashed border-gray-600 rounded-lg p-8 text-center hover:border-gray-500 transition-colors">
                            <input
                                type="file"
                                id="certificate-upload"
                                accept=".pem,.crt,.cer,.der,.p12,.pfx"
                                onChange={handleFileUpload}
                                className="hidden"
                                disabled={isProcessing}
                            />
                            <label
                                htmlFor="certificate-upload"
                                className={`cursor-pointer flex flex-col items-center space-y-3 ${isProcessing ? 'opacity-50' : ''}`}
                            >
                                {isProcessing ? (
                                    <div className="animate-spin">
                                        <Upload className="w-12 h-12 text-blue-400" />
                                    </div>
                                ) : (
                                    <Upload className="w-12 h-12 text-gray-400" />
                                )}
                                <div>
                                    <p className="text-white font-medium">
                                        {isProcessing ? 'Обробка сертифіката...' : 'Завантажте SSL сертифікат'}
                                    </p>
                                    <p className="text-gray-400 text-sm mt-1">
                                        Підтримувані формати: .pem, .crt, .cer, .der, .p12, .pfx
                                    </p>
                                </div>
                            </label>
                        </div>

                        {certificateFile && !isProcessing && (
                            <div className="flex items-center space-x-3 p-3 bg-gray-700 rounded-lg">
                                <FileText className="w-5 h-5 text-green-400" />
                                <div className="flex-1">
                                    <p className="text-white font-medium">{certificateFile.name}</p>
                                    <p className="text-gray-400 text-sm">
                                        Розмір: {(certificateFile.size / 1024).toFixed(2)} KB
                                    </p>
                                </div>
                            </div>
                        )}

                        {error && (
                            <div className="flex items-center space-x-3 p-3 bg-red-900 bg-opacity-50 rounded-lg">
                                <AlertCircle className="w-5 h-5 text-red-400" />
                                <p className="text-red-400 text-sm">{error}</p>
                            </div>
                        )}
                    </div>
                ) : (
                    /* Extracted Data Display */
                    <div className="space-y-6">
                        <div className="flex items-center space-x-3 p-3 bg-green-900 bg-opacity-30 rounded-lg">
                            <CheckCircle className="w-5 h-5 text-green-400" />
                            <p className="text-green-400 font-medium">Сертифікат успішно оброблено</p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-4">
                                <div className="bg-gray-700 rounded-lg p-4">
                                    <div className="flex items-center space-x-2 mb-3">
                                        <User className="w-4 h-4 text-blue-400" />
                                        <h3 className="text-white font-medium">Дані користувача</h3>
                                    </div>
                                    <div className="space-y-2">
                                        <div>
                                            <p className="text-gray-400 text-xs">Ім'я користувача (CN)</p>
                                            <p className="text-white font-mono text-sm">{extractedData.ssl_cn}</p>
                                        </div>
                                        <div>
                                            <p className="text-gray-400 text-xs">Відображуване ім'я</p>
                                            <p className="text-white font-mono text-sm">{extractedData.ssl_cn}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <div className="bg-gray-700 rounded-lg p-4">
                                    <div className="flex items-center space-x-2 mb-3">
                                        <Key className="w-4 h-4 text-yellow-400" />
                                        <h3 className="text-white font-medium">Дані сертифіката</h3>
                                    </div>
                                    <div className="space-y-2">
                                        <div>
                                            <p className="text-gray-400 text-xs">Серійний номер</p>
                                            <p className="text-white font-mono text-xs break-all">{extractedData.ssl_serial}</p>
                                        </div>
                                        <div>
                                            <p className="text-gray-400 text-xs">Відбиток (Fingerprint)</p>
                                            <p className="text-white font-mono text-xs break-all">{extractedData.ssl_fingerprint}</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-gray-700 rounded-lg p-4">
                                    <div className="flex items-center space-x-2 mb-3">
                                        <Shield className="w-4 h-4 text-green-400" />
                                        <h3 className="text-white font-medium">Видавець</h3>
                                    </div>
                                    <p className="text-white font-mono text-xs break-all">{extractedData.ssl_issuer}</p>
                                </div>
                            </div>
                        </div>

                        <div className="bg-gray-700 rounded-lg p-4">
                            <div className="flex items-center space-x-2 mb-3">
                                <MapPin className="w-4 h-4 text-purple-400" />
                                <h3 className="text-white font-medium">Призначення на пост</h3>
                            </div>
                            <select
                                className="w-full p-2 bg-gray-600 text-white rounded border border-gray-500 focus:border-blue-400 focus:outline-none"
                                value={selectedPost}
                                onChange={(e) => setSelectedPost(e.target.value)}
                            >
                                <option value="">Оберіть пост (опціонально)</option>
                                {posts.map(post => (
                                    <option key={post.id} value={post.id}>
                                        {post.name} ({post.code})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="bg-gray-700 rounded-lg p-4">
                            <div className="flex items-center space-x-2 mb-3">
                                <Shield className="w-4 h-4 text-blue-400" />
                                <h3 className="text-white font-medium">Призначення ролі</h3>
                            </div>
                            <select
                                className="w-full p-2 bg-gray-600 text-white rounded border border-gray-500 focus:border-blue-400 focus:outline-none"
                                value={selectedRole}
                                onChange={(e) => setSelectedRole(e.target.value)}
                                required
                            >
                                <option value="" disabled>Оберіть роль (обов'язково)</option>
                                {roles.map(role => (
                                    <option key={role.id} value={role.id}>
                                        {role.display_name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {error && (
                            <div className="flex items-center space-x-3 p-3 bg-red-900 bg-opacity-50 rounded-lg">
                                <AlertCircle className="w-5 h-5 text-red-400" />
                                <p className="text-red-400 text-sm">{error}</p>
                            </div>
                        )}
                    </div>
                )}

                {/* Actions */}
                <div className="flex justify-end space-x-3 mt-6 pt-6 border-t border-gray-700">
                    <button
                        onClick={handleClose}
                        disabled={isProcessing}
                        className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 transition-colors disabled:opacity-50"
                    >
                        {extractedData ? 'Скасувати' : 'Закрити'}
                    </button>

                    {extractedData && (
                        <button
                            onClick={handleCreateUser}
                            disabled={isProcessing || isLoading}
                            className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center space-x-2"
                        >
                            {(isProcessing || isLoading) ? (
                                <>
                                    <div className="animate-spin">
                                        <User className="w-4 h-4" />
                                    </div>
                                    <span>Створення...</span>
                                </>
                            ) : (
                                <>
                                    <User className="w-4 h-4" />
                                    <span>Створити користувача</span>
                                </>
                            )}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CertificateUploadModal;