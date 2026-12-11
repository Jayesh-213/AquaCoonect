import React, { createContext, useState, useEffect, useContext } from 'react';
import api from '../api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const checkAuth = async () => {
            const token = localStorage.getItem('token');
            if (token) {
                try {
                    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
                    const res = await api.get('/api/users/me');
                    if (res.data && res.data.success) {
                        setUser(res.data.data);
                    } else {
                        localStorage.removeItem('token');
                        delete api.defaults.headers.common['Authorization'];
                    }
                } catch (err) {
                    console.error('Auth check failed:', err);
                    localStorage.removeItem('token');
                    delete api.defaults.headers.common['Authorization'];
                }
            }
            setLoading(false);
        };
        checkAuth();
    }, []);

    // Helper to extract meaningful error message from any API error shape
    const extractError = (err, fallback) => {
        const data = err.response?.data;
        if (!data) return err.message || fallback;
        // Backend may return { error: "..." } or { errors: ["...", "..."] }
        if (data.error) return data.error;
        if (data.errors && Array.isArray(data.errors)) return data.errors.join('. ');
        return fallback;
    };

    const login = async (credentials) => {
        try {
            const res = await api.post('/api/users/login', credentials);
            if (res.data && res.data.success) {
                localStorage.setItem('token', res.data.token);
                api.defaults.headers.common['Authorization'] = `Bearer ${res.data.token}`;
                setUser(res.data.data);
                return { success: true };
            }
            return { success: false, error: res.data?.error || 'Login failed' };
        } catch (err) {
            console.error('Login error:', err);
            return { success: false, error: extractError(err, 'Login failed. Please check your credentials.') };
        }
    };

    const register = async ({ username, email, phone, password }) => {
        try {
            const res = await api.post('/api/users/register', { username, email, phone: phone || null, password });
            if (res.data && res.data.success) {
                localStorage.setItem('token', res.data.token);
                api.defaults.headers.common['Authorization'] = `Bearer ${res.data.token}`;
                setUser(res.data.data);
                return { success: true };
            }
            // Non-2xx that didn't throw (shouldn't happen with axios, but just in case)
            const errorMsg = res.data?.error || (res.data?.errors && res.data.errors.join('. ')) || 'Registration failed';
            return { success: false, error: errorMsg };
        } catch (err) {
            console.error('Register error:', err);
            return { success: false, error: extractError(err, 'Registration failed. Please try again.') };
        }
    };

    const logout = () => {
        localStorage.removeItem('token');
        delete api.defaults.headers.common['Authorization'];
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, loading, login, register, logout }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
