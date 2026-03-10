import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import { Toaster } from '@/components/ui/sonner';

// Layouts
import Layout from '@/components/Layout';

// Pages - Auth
import Login from '@/pages/auth/Login';

// Pages - Dashboard
import Dashboard from '@/pages/dashboard/Dashboard';

// Components
import { Loader2 } from 'lucide-react';

// =====================================================
// PROTECTED ROUTE
// =====================================================

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

// =====================================================
// PUBLIC ROUTE
// =====================================================

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}

// =====================================================
// PLACEHOLDER PAGES
// =====================================================

function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-96 text-center">
      <h1 className="text-2xl font-bold text-slate-900 mb-2">{title}</h1>
      <p className="text-slate-500">Esta página está em desenvolvimento.</p>
    </div>
  );
}

// =====================================================
// APP
// =====================================================

function AppRoutes() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route
        path="/login"
        element={
          <PublicRoute>
            <Login />
          </PublicRoute>
        }
      />

      {/* Protected Routes */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        
        {/* Veículos */}
        <Route path="veiculos" element={<PlaceholderPage title="Veículos" />} />
        <Route path="veiculos/:id" element={<PlaceholderPage title="Detalhes do Veículo" />} />
        <Route path="veiculos/novo" element={<PlaceholderPage title="Novo Veículo" />} />
        
        {/* Vistorias */}
        <Route path="vistorias" element={<PlaceholderPage title="Vistorias" />} />
        <Route path="vistorias/:id" element={<PlaceholderPage title="Detalhes da Vistoria" />} />
        <Route path="vistorias/nova" element={<PlaceholderPage title="Nova Vistoria" />} />
        
        {/* Avarias */}
        <Route path="avarias" element={<PlaceholderPage title="Avarias" />} />
        <Route path="avarias/:id" element={<PlaceholderPage title="Detalhes da Avaria" />} />
        
        {/* Checklists */}
        <Route path="checklists" element={<PlaceholderPage title="Checklists" />} />
        <Route path="checklists/:id" element={<PlaceholderPage title="Detalhes do Checklist" />} />
        
        {/* Documentos */}
        <Route path="documentos" element={<PlaceholderPage title="Documentos" />} />
        
        {/* Usuários */}
        <Route path="usuarios" element={<PlaceholderPage title="Usuários" />} />
        <Route path="usuarios/:id" element={<PlaceholderPage title="Detalhes do Usuário" />} />
        
        {/* Filiais */}
        <Route path="filiais" element={<PlaceholderPage title="Filiais" />} />
        
        {/* Configurações */}
        <Route path="configuracoes" element={<PlaceholderPage title="Configurações" />} />
        <Route path="perfil" element={<PlaceholderPage title="Meu Perfil" />} />
      </Route>

      {/* 404 */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </AuthProvider>
  );
}

export default App;
