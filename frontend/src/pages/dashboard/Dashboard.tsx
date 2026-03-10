import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { dashboardService } from '@/services/dashboardService';
import { DashboardData } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Car,
  ClipboardCheck,
  Wrench,
  FileWarning,
  Users,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  Clock,
  ArrowRight,
  Plus,
} from 'lucide-react';

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      const dashboardData = await dashboardService.getDashboardData();
      setData(dashboardData);
    } catch (error) {
      console.error('Error loading dashboard:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'DISPONIVEL':
      case 'APROVADO':
        return 'bg-green-100 text-green-800';
      case 'EM_USO':
        return 'bg-blue-100 text-blue-800';
      case 'EM_MANUTENCAO':
        return 'bg-yellow-100 text-yellow-800';
      case 'BLOQUEADO':
      case 'REPROVADO':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center h-96">
        <p className="text-slate-500">Erro ao carregar dashboard</p>
      </div>
    );
  }

  const { kpis, vistoriasRecentes, avariasRecentes, veiculosTopOcorrencias } = data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-slate-500">Bem-vindo, {user?.nome}</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => navigate('/vistorias/nova')}>
            <Plus className="w-4 h-4 mr-2" />
            Nova Vistoria
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title="Total de Veículos"
          value={kpis.veiculos.total}
          subtitle={`${kpis.veiculos.disponiveis} disponíveis`}
          icon={Car}
          color="blue"
        />
        <KPICard
          title="Vistorias do Mês"
          value={kpis.vistorias.mesAtual}
          subtitle={`${kpis.vistorias.hoje} hoje`}
          icon={ClipboardCheck}
          color="green"
        />
        <KPICard
          title="Avarias Pendentes"
          value={kpis.avarias.pendentes}
          subtitle={`${kpis.avarias.novas} novas`}
          icon={Wrench}
          color="yellow"
        />
        <KPICard
          title="Documentos Vencendo"
          value={kpis.documentos.vencendo30Dias}
          subtitle={`${kpis.documentos.vencidos} vencidos`}
          icon={FileWarning}
          color="red"
        />
      </div>

      {/* Status dos Veículos */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Car className="w-5 h-5" />
            Status da Frota
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <StatusBadge
              label="Disponíveis"
              value={kpis.veiculos.disponiveis}
              total={kpis.veiculos.total}
              color="green"
            />
            <StatusBadge
              label="Em Uso"
              value={kpis.veiculos.emUso}
              total={kpis.veiculos.total}
              color="blue"
            />
            <StatusBadge
              label="Manutenção"
              value={kpis.veiculos.emManutencao}
              total={kpis.veiculos.total}
              color="yellow"
            />
            <StatusBadge
              label="Bloqueados"
              value={kpis.veiculos.bloqueados}
              total={kpis.veiculos.total}
              color="red"
            />
            <StatusBadge
              label="Total"
              value={kpis.veiculos.total}
              total={kpis.veiculos.total}
              color="slate"
            />
          </div>
        </CardContent>
      </Card>

      {/* Grid de conteúdo */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Vistorias Recentes */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5" />
              Vistorias Recentes
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/vistorias')}>
              Ver todas
              <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {vistoriasRecentes.length === 0 ? (
                <p className="text-slate-500 text-center py-4">Nenhuma vistoria recente</p>
              ) : (
                vistoriasRecentes.slice(0, 5).map((vistoria) => (
                  <div
                    key={vistoria.id}
                    className="flex items-center justify-between p-3 bg-slate-50 rounded-lg hover:bg-slate-100 cursor-pointer transition-colors"
                    onClick={() => navigate(`/vistorias/${vistoria.id}`)}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-2 h-2 rounded-full ${
                        vistoria.status === 'CONCLUIDA' ? 'bg-green-500' : 'bg-yellow-500'
                      }`} />
                      <div>
                        <p className="font-medium text-sm">{vistoria.vehicle?.placa}</p>
                        <p className="text-xs text-slate-500">{vistoria.protocolo}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <Badge variant="outline" className={getStatusColor(vistoria.status)}>
                        {vistoria.status}
                      </Badge>
                      <p className="text-xs text-slate-500 mt-1">
                        {new Date(vistoria.dataInicio).toLocaleDateString('pt-BR')}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Avarias Recentes */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              Avarias Recentes
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/avarias')}>
              Ver todas
              <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {avariasRecentes.length === 0 ? (
                <p className="text-slate-500 text-center py-4">Nenhuma avaria registrada</p>
              ) : (
                avariasRecentes.slice(0, 5).map((avaria) => (
                  <div
                    key={avaria.id}
                    className="flex items-center justify-between p-3 bg-slate-50 rounded-lg hover:bg-slate-100 cursor-pointer transition-colors"
                    onClick={() => navigate(`/avarias/${avaria.id}`)}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-2 h-2 rounded-full ${
                        avaria.severidade === 'CRITICO' ? 'bg-red-500' :
                        avaria.severidade === 'GRAVE' ? 'bg-orange-500' :
                        avaria.severidade === 'MODERADO' ? 'bg-yellow-500' : 'bg-green-500'
                      }`} />
                      <div>
                        <p className="font-medium text-sm">{avaria.vehicle?.placa}</p>
                        <p className="text-xs text-slate-500">{avaria.tipo} - {avaria.localizacao}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <Badge variant="outline" className={getStatusColor(avaria.status)}>
                        {avaria.status}
                      </Badge>
                      <p className="text-xs text-slate-500 mt-1">
                        {new Date(avaria.dataIdentificacao).toLocaleDateString('pt-BR')}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Veículos com Mais Ocorrências */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            Veículos com Mais Ocorrências
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {veiculosTopOcorrencias.map((veiculo) => (
              <div
                key={veiculo.id}
                className="p-4 bg-slate-50 rounded-lg hover:bg-slate-100 cursor-pointer transition-colors"
                onClick={() => navigate(`/veiculos/${veiculo.id}`)}
              >
                <p className="font-semibold text-lg">{veiculo.placa}</p>
                <p className="text-sm text-slate-500">{veiculo.marca} {veiculo.modelo}</p>
                <div className="flex items-center gap-4 mt-2 text-xs">
                  <span className="text-red-600">
                    <AlertTriangle className="w-3 h-3 inline mr-1" />
                    {veiculo.totalAvarias} avarias
                  </span>
                  <span className="text-blue-600">
                    <ClipboardCheck className="w-3 h-3 inline mr-1" />
                    {veiculo.totalVistorias} vistorias
                  </span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// =====================================================
// COMPONENTES AUXILIARES
// =====================================================

function KPICard({
  title,
  value,
  subtitle,
  icon: Icon,
  color,
}: {
  title: string;
  value: number;
  subtitle: string;
  icon: React.ElementType;
  color: string;
}) {
  const colorClasses: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    yellow: 'bg-yellow-50 text-yellow-600',
    red: 'bg-red-50 text-red-600',
  };

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-500">{title}</p>
            <p className="text-3xl font-bold mt-1">{value}</p>
            <p className="text-xs text-slate-400 mt-1">{subtitle}</p>
          </div>
          <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${colorClasses[color]}`}>
            <Icon className="w-6 h-6" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function StatusBadge({
  label,
  value,
  total,
  color,
}: {
  label: string;
  value: number;
  total: number;
  color: string;
}) {
  const percentage = total > 0 ? (value / total) * 100 : 0;

  const colorClasses: Record<string, { bg: string; bar: string }> = {
    green: { bg: 'bg-green-50', bar: 'bg-green-500' },
    blue: { bg: 'bg-blue-50', bar: 'bg-blue-500' },
    yellow: { bg: 'bg-yellow-50', bar: 'bg-yellow-500' },
    red: { bg: 'bg-red-50', bar: 'bg-red-500' },
    slate: { bg: 'bg-slate-50', bar: 'bg-slate-500' },
  };

  return (
    <div className={`p-3 rounded-lg ${colorClasses[color].bg}`}>
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-xl font-bold">{value}</p>
      <div className="w-full h-1.5 bg-slate-200 rounded-full mt-2">
        <div
          className={`h-full rounded-full ${colorClasses[color].bar}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-32" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
      <Skeleton className="h-48" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Skeleton className="h-80" />
        <Skeleton className="h-80" />
      </div>
    </div>
  );
}
