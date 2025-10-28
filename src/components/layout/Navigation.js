import React from 'react';
import { Shield } from 'lucide-react';

const Navigation = () => {
    return (
        <nav className="bg-gray-800 border-b border-gray-600">
            <div className="max-w-7xl mx-auto px-4">
                <div className="flex items-center justify-between h-16">
                    <div className="flex items-center gap-3">
                        <Shield className="w-8 h-8 text-green-400" />
                        <span className="text-white font-bold text-lg">Система моніторингу</span>
                    </div>
                </div>
            </div>
        </nav>
    );
};

export default Navigation;