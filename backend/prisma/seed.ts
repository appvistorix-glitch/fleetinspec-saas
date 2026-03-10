import { PrismaClient, UserPerfil, Plano, TenantStatus, UserStatus, VehicleTipo, VehicleCategoria, Combustivel, StatusOperacional, TipoVistoria } from '@prisma/client';
import { hashPassword } from '../src/utils/crypto';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // =====================================================
  // 1. CRIAR SUPER ADMIN
  // =====================================================
  console.log('Creating Super Admin...');
  
  const superAdminPassword = await hashPassword('Admin@123');
  
  const superAdmin = await prisma.user.upsert({
    where: { email: 'superadmin@fleetinspec.com' },
    update: {},
    create: {
      nome: 'Super Administrador',
      email: 'superadmin@fleetinspec.com',
      senhaHash: superAdminPassword,
      perfil: 'SUPER_ADMIN',
      status: 'ATIVO',
      emailVerificado: true,
    },
  });

  console.log(`✅ Super Admin created: ${superAdmin.email}`);

  // =====================================================
  // 2. CRIAR EMPRESA DEMO
  // =====================================================
  console.log('Creating Demo Tenant...');

  const demoTenant = await prisma.tenant.upsert({
    where: { cnpj: '12345678000195' },
    update: {},
    create: {
      razaoSocial: 'Transportes Demo Ltda',
      nomeFantasia: 'Fleet Demo',
      cnpj: '12345678000195',
      email: 'contato@fleetdemo.com',
      telefone: '(11) 3333-4444',
      cep: '01310-100',
      logradouro: 'Avenida Paulista',
      numero: '1000',
      complemento: 'Sala 500',
      bairro: 'Bela Vista',
      cidade: 'São Paulo',
      estado: 'SP',
      plano: 'PROFISSIONAL',
      status: 'ATIVO',
      limiteUsuarios: 20,
      limiteVeiculos: 50,
      limiteArmazenamentoGb: 100,
      responsavelNome: 'João da Silva',
      responsavelEmail: 'joao@fleetdemo.com',
      responsavelTelefone: '(11) 99999-8888',
    },
  });

  console.log(`✅ Demo Tenant created: ${demoTenant.nomeFantasia}`);

  // Criar configurações da empresa
  await prisma.tenantSettings.upsert({
    where: { tenantId: demoTenant.id },
    update: {},
    create: {
      tenantId: demoTenant.id,
    },
  });

  // =====================================================
  // 3. CRIAR FILIAIS
  // =====================================================
  console.log('Creating Branches...');

  const branchSP = await prisma.branch.upsert({
    where: { id: 'branch-sp-001' },
    update: {},
    create: {
      id: 'branch-sp-001',
      tenantId: demoTenant.id,
      nome: 'Matriz - São Paulo',
      codigo: 'SP01',
      cep: '01310-100',
      logradouro: 'Avenida Paulista',
      numero: '1000',
      bairro: 'Bela Vista',
      cidade: 'São Paulo',
      estado: 'SP',
      telefone: '(11) 3333-4444',
      email: 'sp@fleetdemo.com',
    },
  });

  const branchRJ = await prisma.branch.upsert({
    where: { id: 'branch-rj-001' },
    update: {},
    create: {
      id: 'branch-rj-001',
      tenantId: demoTenant.id,
      nome: 'Filial - Rio de Janeiro',
      codigo: 'RJ01',
      cep: '20040-010',
      logradouro: 'Avenida Rio Branco',
      numero: '500',
      bairro: 'Centro',
      cidade: 'Rio de Janeiro',
      estado: 'RJ',
      telefone: '(21) 3333-5555',
      email: 'rj@fleetdemo.com',
    },
  });

  console.log(`✅ Branches created: ${branchSP.nome}, ${branchRJ.nome}`);

  // =====================================================
  // 4. CRIAR USUÁRIOS
  // =====================================================
  console.log('Creating Users...');

  const adminPassword = await hashPassword('Admin@123');
  const userPassword = await hashPassword('User@123');

  const admin = await prisma.user.upsert({
    where: { email: 'admin@fleetdemo.com' },
    update: {},
    create: {
      nome: 'Administrador Demo',
      email: 'admin@fleetdemo.com',
      senhaHash: adminPassword,
      perfil: 'ADMIN',
      status: 'ATIVO',
      tenantId: demoTenant.id,
      branchId: branchSP.id,
      emailVerificado: true,
    },
  });

  const fleetManager = await prisma.user.upsert({
    where: { email: 'gestor@fleetdemo.com' },
    update: {},
    create: {
      nome: 'Gestor de Frota',
      email: 'gestor@fleetdemo.com',
      senhaHash: userPassword,
      perfil: 'FLEET_MANAGER',
      status: 'ATIVO',
      tenantId: demoTenant.id,
      branchId: branchSP.id,
      emailVerificado: true,
    },
  });

  const inspector = await prisma.user.upsert({
    where: { email: 'vistoriador@fleetdemo.com' },
    update: {},
    create: {
      nome: 'Vistoriador Principal',
      email: 'vistoriador@fleetdemo.com',
      senhaHash: userPassword,
      perfil: 'INSPECTOR',
      status: 'ATIVO',
      tenantId: demoTenant.id,
      branchId: branchSP.id,
      emailVerificado: true,
    },
  });

  const driver = await prisma.user.upsert({
    where: { email: 'motorista@fleetdemo.com' },
    update: {},
    create: {
      nome: 'Motorista Demo',
      email: 'motorista@fleetdemo.com',
      senhaHash: userPassword,
      perfil: 'DRIVER',
      status: 'ATIVO',
      tenantId: demoTenant.id,
      branchId: branchSP.id,
      emailVerificado: true,
    },
  });

  console.log(`✅ Users created: ${admin.nome}, ${fleetManager.nome}, ${inspector.nome}, ${driver.nome}`);

  // =====================================================
  // 5. CRIAR VEÍCULOS
  // =====================================================
  console.log('Creating Vehicles...');

  const vehicles = [
    {
      placa: 'ABC1234',
      marca: 'Toyota',
      modelo: 'Corolla',
      anoFabricacao: 2022,
      anoModelo: 2023,
      cor: 'Prata',
      combustivel: 'FLEX',
      categoria: 'PASSEIO',
      tipo: 'LEVE',
      quilometragemAtual: 15000,
      statusOperacional: 'DISPONIVEL',
    },
    {
      placa: 'DEF5678',
      marca: 'Honda',
      modelo: 'Civic',
      anoFabricacao: 2021,
      anoModelo: 2022,
      cor: 'Preto',
      combustivel: 'FLEX',
      categoria: 'PASSEIO',
      tipo: 'LEVE',
      quilometragemAtual: 25000,
      statusOperacional: 'EM_USO',
    },
    {
      placa: 'GHI9012',
      marca: 'Ford',
      modelo: 'Ranger',
      anoFabricacao: 2023,
      anoModelo: 2023,
      cor: 'Branco',
      combustivel: 'DIESEL',
      categoria: 'CAMINHONETE',
      tipo: 'MEDIO',
      quilometragemAtual: 8000,
      statusOperacional: 'DISPONIVEL',
    },
    {
      placa: 'JKL3456',
      marca: 'Volkswagen',
      modelo: 'Delivery',
      anoFabricacao: 2022,
      anoModelo: 2022,
      cor: 'Azul',
      combustivel: 'DIESEL',
      categoria: 'CAMINHAO',
      tipo: 'PESADO',
      quilometragemAtual: 45000,
      statusOperacional: 'EM_MANUTENCAO',
    },
    {
      placa: 'MNO7890',
      marca: 'Fiat',
      modelo: 'Strada',
      anoFabricacao: 2023,
      anoModelo: 2023,
      cor: 'Vermelho',
      combustivel: 'FLEX',
      categoria: 'CAMINHONETE',
      tipo: 'LEVE',
      quilometragemAtual: 5000,
      statusOperacional: 'DISPONIVEL',
    },
  ];

  for (const vehicleData of vehicles) {
    await prisma.vehicle.upsert({
      where: { placa: vehicleData.placa },
      update: {},
      create: {
        ...vehicleData,
        tenantId: demoTenant.id,
        branchId: branchSP.id,
        renavam: Math.random().toString().slice(2, 13),
        chassi: '9BWZZZ377VT004251',
      },
    });
  }

  console.log(`✅ ${vehicles.length} Vehicles created`);

  // =====================================================
  // 6. CRIAR CHECKLIST PADRÃO
  // =====================================================
  console.log('Creating Default Checklist...');

  const checklist = await prisma.checklistTemplate.upsert({
    where: { id: 'checklist-default-001' },
    update: {},
    create: {
      id: 'checklist-default-001',
      tenantId: demoTenant.id,
      nome: 'Checklist Padrão de Vistoria',
      descricao: 'Checklist completo para vistoria de entrada e saída de veículos',
      tipoVistoria: 'ENTRADA',
      tipoVeiculo: ['LEVE', 'MEDIO'],
      ativo: true,
      padrao: true,
      sections: {
        create: [
          {
            nome: 'Documentação',
            descricao: 'Verificação de documentos do veículo',
            ordem: 1,
            obrigatoria: true,
            items: {
              create: [
                { pergunta: 'CRLV está presente e válido?', ordem: 1, tipoResposta: 'SIM_NAO', obrigatorio: true, peso: 1 },
                { pergunta: 'Seguro está válido?', ordem: 2, tipoResposta: 'SIM_NAO', obrigatorio: true, peso: 1 },
                { pergunta: 'Certificado de vistoria obrigatória está válido?', ordem: 3, tipoResposta: 'SIM_NAO', obrigatorio: true, peso: 1 },
              ],
            },
          },
          {
            nome: 'Pneus',
            descricao: 'Estado dos pneus do veículo',
            ordem: 2,
            obrigatoria: true,
            items: {
              create: [
                { pergunta: 'Pneus dianteiros estão em bom estado?', ordem: 1, tipoResposta: 'CONFORME_NAO_CONFORME', obrigatorio: true, peso: 2, fotoObrigatoria: true },
                { pergunta: 'Pneus traseiros estão em bom estado?', ordem: 2, tipoResposta: 'CONFORME_NAO_CONFORME', obrigatorio: true, peso: 2, fotoObrigatoria: true },
                { pergunta: 'Estepe está presente e em bom estado?', ordem: 3, tipoResposta: 'SIM_NAO', obrigatorio: true, peso: 1 },
              ],
            },
          },
          {
            nome: 'Lataria e Pintura',
            descricao: 'Estado da lataria e pintura do veículo',
            ordem: 3,
            obrigatoria: true,
            items: {
              create: [
                { pergunta: 'Parachoque dianteiro está em bom estado?', ordem: 1, tipoResposta: 'CONFORME_NAO_CONFORME', obrigatorio: true, peso: 1, fotoObrigatoria: true },
                { pergunta: 'Parachoque traseiro está em bom estado?', ordem: 2, tipoResposta: 'CONFORME_NAO_CONFORME', obrigatorio: true, peso: 1, fotoObrigatoria: true },
                { pergunta: 'Lateral esquerda está em bom estado?', ordem: 3, tipoResposta: 'CONFORME_NAO_CONFORME', obrigatorio: true, peso: 1, fotoObrigatoria: true },
                { pergunta: 'Lateral direita está em bom estado?', ordem: 4, tipoResposta: 'CONFORME_NAO_CONFORME', obrigatorio: true, peso: 1, fotoObrigatoria: true },
                { pergunta: 'Capô está em bom estado?', ordem: 5, tipoResposta: 'CONFORME_NAO_CONFORME', obrigatorio: true, peso: 1, fotoObrigatoria: true },
                { pergunta: 'Porta-malas está em bom estado?', ordem: 6, tipoResposta: 'CONFORME_NAO_CONFORME', obrigatorio: true, peso: 1, fotoObrigatoria: true },
              ],
            },
          },
          {
            nome: 'Iluminação',
            descricao: 'Funcionamento das luzes do veículo',
            ordem: 4,
            obrigatoria: true,
            items: {
              create: [
                { pergunta: 'Faróis dianteiros funcionam corretamente?', ordem: 1, tipoResposta: 'SIM_NAO', obrigatorio: true, peso: 2 },
                { pergunta: 'Lanternas traseiras funcionam corretamente?', ordem: 2, tipoResposta: 'SIM_NAO', obrigatorio: true, peso: 2 },
                { pergunta: 'Luzes de seta funcionam corretamente?', ordem: 3, tipoResposta: 'SIM_NAO', obrigatorio: true, peso: 2 },
                { pergunta: 'Luz de freio funciona corretamente?', ordem: 4, tipoResposta: 'SIM_NAO', obrigatorio: true, peso: 2 },
              ],
            },
          },
          {
            nome: 'Interior',
            descricao: 'Estado do interior do veículo',
            ordem: 5,
            obrigatoria: true,
            items: {
              create: [
                { pergunta: 'Bancos estão em bom estado?', ordem: 1, tipoResposta: 'CONFORME_NAO_CONFORME', obrigatorio: true, peso: 1 },
                { pergunta: 'Painel está em bom estado?', ordem: 2, tipoResposta: 'CONFORME_NAO_CONFORME', obrigatorio: true, peso: 1 },
                { pergunta: 'Ar-condicionado funciona corretamente?', ordem: 3, tipoResposta: 'SIM_NAO', obrigatorio: false, peso: 1 },
                { pergunta: 'Limpo e organizado?', ordem: 4, tipoResposta: 'SIM_NAO', obrigatorio: true, peso: 1 },
              ],
            },
          },
          {
            nome: 'Acessórios e Equipamentos',
            descricao: 'Verificação de acessórios obrigatórios',
            ordem: 6,
            obrigatoria: true,
            items: {
              create: [
                { pergunta: 'Macaco está presente?', ordem: 1, tipoResposta: 'SIM_NAO', obrigatorio: true, peso: 1 },
                { pergunta: 'Chave de roda está presente?', ordem: 2, tipoResposta: 'SIM_NAO', obrigatorio: true, peso: 1 },
                { pergunta: 'Triângulo de segurança está presente?', ordem: 3, tipoResposta: 'SIM_NAO', obrigatorio: true, peso: 1 },
                { pergunta: 'Extintor de incêndio está presente e válido?', ordem: 4, tipoResposta: 'SIM_NAO', obrigatorio: true, peso: 2 },
                { pergunta: 'Kit de primeiros socorros está presente?', ordem: 5, tipoResposta: 'SIM_NAO', obrigatorio: true, peso: 1 },
              ],
            },
          },
        ],
      },
    },
  });

  console.log(`✅ Checklist created: ${checklist.nome}`);

  // Atualiza configurações para usar o checklist padrão
  await prisma.tenantSettings.update({
    where: { tenantId: demoTenant.id },
    data: { checklistPadraoId: checklist.id },
  });

  // =====================================================
  // RESUMO
  // =====================================================
  console.log('\n🎉 Seed completed successfully!');
  console.log('\n📊 Summary:');
  console.log(`   - Super Admin: superadmin@fleetinspec.com / Admin@123`);
  console.log(`   - Demo Tenant: ${demoTenant.nomeFantasia}`);
  console.log(`   - Branches: 2`);
  console.log(`   - Users: 4 (admin, gestor, vistoriador, motorista) - Senha: Admin@123 ou User@123`);
  console.log(`   - Vehicles: ${vehicles.length}`);
  console.log(`   - Checklists: 1`);
  console.log('\n🔑 Login credentials:');
  console.log(`   - Super Admin: superadmin@fleetinspec.com / Admin@123`);
  console.log(`   - Admin Demo: admin@fleetdemo.com / Admin@123`);
  console.log(`   - Other users: [email] / User@123`);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
