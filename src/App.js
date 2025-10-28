import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import CertificateLoginModal from './components/auth/CertificateLoginModal';
import Navigation from './components/layout/Navigation';
import UserPage from './components/pages/UserPage';
import AdminPage from './components/pages/AdminPage';
import LoginPage from './components/pages/LoginPage';

function AppContent() {
    const { loading, showCertificateModal, certificateError, handleCertificateValid, handleCertificateInvalid, closeModal, user, permissions } = useAuth();

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-900 flex items-center justify-center">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
                    <p className="text-white text-lg">Завантаження системи...</p>
                </div>
            </div>
        );
    }

    // Debug інформація про автентифікацію
    if (user && !loading) {
        console.log('🎭 Поточний користувач в системі:', user);
        console.log('🔑 Права доступу:', permissions);
    }

    return (
        <div className="min-h-screen bg-gray-900">
            {/* Debug панель */}
            {user && !loading && (
                <div className="bg-green-900/20 border border-green-500/50 p-4 text-green-300 text-sm">
                    <div className="max-w-7xl mx-auto">
                        <strong>🔐 Debug Info:</strong>
                        {' '}{user?.username} ({user?.role}) |
                        {' '}Права: {permissions?.join(', ')} |
                        {' '}Post ID: {user?.post_id}
                    </div>
                </div>
            )}

            <Navigation />
            <main>
                <Routes>
                    <Route path="/" element={<UserPage title="Головна сторінка" />} />
                    <Route path="/admin" element={<AdminPage title="Адмін панель" />} />
                </Routes>
            </main>

            {/* Certificate Login Modal */}
            <CertificateLoginModal
                isOpen={showCertificateModal}
                onClose={closeModal}
                onCertificateValid={handleCertificateValid}
                onCertificateInvalid={handleCertificateInvalid}
                isLoading={loading}
            />
        </div>
    );
}

function App() {
    return (
        <AuthProvider>
            <Router>
                <AppContent />
            </Router>
        </AuthProvider>
    );
}

export default App;