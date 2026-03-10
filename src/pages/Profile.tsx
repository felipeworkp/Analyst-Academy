import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { User } from '../types';
import { 
  User as UserIcon, 
  Mail, 
  Phone, 
  Briefcase, 
  Calendar, 
  Shield, 
  Save,
  Lock,
  CheckCircle2,
  Moon,
  Sun
} from 'lucide-react';
import { format } from 'date-fns';
import { motion } from 'motion/react';
import toast from 'react-hot-toast';

export const Profile: React.FC = () => {
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
  }, []);

  const toggleDarkMode = () => {
    const newDark = !isDark;
    setIsDark(newDark);
    if (newDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  };

  const [formData, setFormData] = useState({
    name: '',
    matricula: '',
    esteira: '',
    supervisor: '',
    admission_date: '',
    password: ''
  });

  useEffect(() => {
    api.getAnalyst(currentUser.id).then(data => {
      setUser(data);
      setFormData({
        name: data.name,
        matricula: data.matricula,
        esteira: data.esteira || '',
        supervisor: data.supervisor || '',
        admission_date: data.admission_date || '',
        password: ''
      });
    }).finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateAnalyst(currentUser.id, formData);
      setSuccess(true);
      toast.success('Perfil atualizado com sucesso');
      // Update local storage user name if changed
      const updatedUser = { ...currentUser, name: formData.name };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      toast.error('Erro ao atualizar perfil');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Meu Perfil</h1>
        <p className="text-slate-500 dark:text-slate-400">Gerencie suas informações pessoais e configurações de conta</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800 text-center">
            <div className="w-24 h-24 bg-blue-500/10 rounded-3xl flex items-center justify-center mx-auto mb-4 border border-blue-500/20">
              <UserIcon className="w-12 h-12 text-blue-500" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">{user.name}</h2>
            <p className="text-slate-500 dark:text-slate-400 text-sm">Login: {user.matricula}</p>
            <div className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-full text-xs font-bold uppercase tracking-wider">
              <Shield className="w-3 h-3" />
              {user.role}
            </div>
          </div>

          <div className="bg-slate-900 p-6 rounded-3xl shadow-lg text-white">
            <h3 className="font-bold mb-4 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-blue-400" />
              Status da Conta
            </h3>
            <div className="space-y-4">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Admissão</span>
                <span className="font-medium">{user.admission_date ? format(new Date(user.admission_date), 'dd/MM/yyyy') : 'N/A'}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Cadastro</span>
                <span className="font-medium">{user.created_at ? format(new Date(user.created_at), 'dd/MM/yyyy') : 'N/A'}</span>
              </div>
              <div className="pt-4 border-t border-slate-800">
                <p className="text-xs text-slate-500 italic">
                  Sua conta é monitorada para fins de segurança e rastreabilidade.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2">
          <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 p-8 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <UserIcon className="w-4 h-4 text-slate-400" />
                  Nome Completo
                </label>
                <input 
                  required
                  type="text"
                  value={formData.name}
                  onChange={e => setFormData({...formData, name: e.target.value})}
                  className="w-full bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all dark:text-white"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-slate-400" />
                  Login
                </label>
                <input 
                  disabled
                  type="text"
                  value={formData.matricula}
                  className="w-full bg-slate-100 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 outline-none text-slate-500 dark:text-slate-500 cursor-not-allowed"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-slate-400" />
                  Esteira
                </label>
                <input 
                  disabled
                  type="text"
                  value={formData.esteira}
                  className="w-full bg-slate-100 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 outline-none text-slate-500 dark:text-slate-500 cursor-not-allowed"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <UserIcon className="w-4 h-4 text-slate-400" />
                  Supervisor
                </label>
                <input 
                  disabled
                  type="text"
                  value={formData.supervisor}
                  className="w-full bg-slate-100 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 outline-none text-slate-500 dark:text-slate-500 cursor-not-allowed"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-4">
              {success && (
                <motion.div 
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="text-blue-600 font-bold flex items-center gap-2"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  Perfil atualizado com sucesso!
                </motion.div>
              )}
              <div className="flex-1" />
              <button 
                type="button"
                onClick={toggleDarkMode}
                className="mr-4 p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
                title={isDark ? "Ativar Modo Claro" : "Ativar Modo Escuro"}
              >
                {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>
              <button 
                type="submit"
                disabled={saving}
                className="bg-blue-500 hover:bg-blue-600 text-white px-8 py-3 rounded-xl font-bold flex items-center gap-2 transition-all shadow-lg shadow-blue-500/20 disabled:opacity-50"
              >
                <Save className="w-5 h-5" />
                {saving ? 'Salvando...' : 'Salvar Alterações'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
