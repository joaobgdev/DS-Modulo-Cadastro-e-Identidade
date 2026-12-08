import fs from 'node:fs';
import path from 'node:path';
import { validateEnv } from './lib/env.mjs';

const realmRoles = [
  { name: 'admin', description: 'Plataforma: administrador técnico do portal. O shell expõe como role=ADMIN e libera a tela de usuários.' },
  { name: 'user', description: 'Plataforma: usuário autenticado. O shell expõe como role=USER. Todo usuário tem este cargo.' },
  { name: 'NUTES_GESTOR', description: 'NUTES: gestor do núcleo. Audita os analistas e vê todas as métricas de todas as clínicas.' },
  { name: 'NUTES_ANALISTA_ESTOQUE', description: 'NUTES: vê o estoque de todas as clínicas.' },
  { name: 'NUTES_ANALISTA_FINANCAS', description: 'NUTES: administração e faturamento (BPA). Analisa as finanças de todas as clínicas.' },
  { name: 'NUTES_ANALISTA_CADASTRO', description: 'NUTES: vê todos os cadastros e conflitos de cadastro de todas as clínicas.' },
  { name: 'CLINICA_GESTOR', description: 'Clínica: aprova e desativa usuários; audita, aprova e cria fichas; define os médicos que podem iniciar teleatendimento; cadastra insumos, categorias e pacotes, opera o estoque, trata recebimentos e consulta relatórios.' },
  { name: 'CLINICA_ESTAGIARIO_ADM', description: 'Clínica: cadastra novos usuários (estagiários, funcionários) que ficam aguardando aprovação do gestor.' },
  { name: 'CLINICA_GESTOR_MODELO', description: 'Clínica: coordenação da clínica. Cria modelos de ficha.' },
  { name: 'CLINICA_OPERADOR_ESTOQUE', description: 'Clínica: opera o estoque (entradas, saídas, devoluções, recebimentos).' },
  { name: 'CLINICA_FINANCEIRO_ESTOQUE', description: 'Clínica: consulta métricas financeiras do estoque.' },
  { name: 'CLINICA_PROFISSIONAL_SAUDE', description: 'Clínica: médico ou enfermeiro. Preenche fichas.' },
  { name: 'CLINICA_ALUNO_SAUDE', description: 'Clínica: aluno da área de saúde. Preenche fichas.' },
  { name: 'CLINICA_MEDICO', description: 'Clínica: no prontuário, acessa e altera dados do paciente e acessa o histórico.' },
  { name: 'CLINICA_MEDICO_TELESAUDE', description: 'Clínica: inicia teleconsultas e vê as próprias consultas marcadas.' },
];

const testUsers = [
  { email: 'nutes.gestor@clindig.local', firstName: 'Gestor', lastName: 'NUTES', group: 'NUTES', role: 'NUTES_GESTOR' },
  { email: 'nutes.analista.estoque@clindig.local', firstName: 'Analista de Estoque', lastName: 'NUTES', group: 'NUTES', role: 'NUTES_ANALISTA_ESTOQUE' },
  { email: 'nutes.analista.financas@clindig.local', firstName: 'Analista de Finanças', lastName: 'NUTES', group: 'NUTES', role: 'NUTES_ANALISTA_FINANCAS' },
  { email: 'nutes.analista.cadastro@clindig.local', firstName: 'Analista de Cadastro', lastName: 'NUTES', group: 'NUTES', role: 'NUTES_ANALISTA_CADASTRO' },
  { email: 'clinica.gestor@clindig.local', firstName: 'Gestor', lastName: 'Clínica', group: 'CLINICA', role: 'CLINICA_GESTOR' },
  { email: 'clinica.estagiario.adm@clindig.local', firstName: 'Estagiário ADM', lastName: 'Clínica', group: 'CLINICA', role: 'CLINICA_ESTAGIARIO_ADM' },
  { email: 'clinica.gestor.modelo@clindig.local', firstName: 'Gestor de Modelo', lastName: 'Clínica', group: 'CLINICA', role: 'CLINICA_GESTOR_MODELO' },
  { email: 'clinica.operador.estoque@clindig.local', firstName: 'Operador de Estoque', lastName: 'Clínica', group: 'CLINICA', role: 'CLINICA_OPERADOR_ESTOQUE' },
  { email: 'clinica.financeiro.estoque@clindig.local', firstName: 'Financeiro de Estoque', lastName: 'Clínica', group: 'CLINICA', role: 'CLINICA_FINANCEIRO_ESTOQUE' },
  { email: 'clinica.profissional.saude@clindig.local', firstName: 'Profissional de Saúde', lastName: 'Clínica', group: 'CLINICA', role: 'CLINICA_PROFISSIONAL_SAUDE' },
  { email: 'clinica.aluno.saude@clindig.local', firstName: 'Aluno de Saúde', lastName: 'Clínica', group: 'CLINICA', role: 'CLINICA_ALUNO_SAUDE' },
  { email: 'clinica.medico@clindig.local', firstName: 'Médico', lastName: 'Clínica', group: 'CLINICA', role: 'CLINICA_MEDICO' },
  { email: 'clinica.medico.telesaude@clindig.local', firstName: 'Médico de Telessaúde', lastName: 'Clínica', group: 'CLINICA', role: 'CLINICA_MEDICO_TELESAUDE' },
];

try {
  const env = validateEnv();
  const outputDir = path.join(process.cwd(), 'infra', 'keycloak', 'realm-import');
  const outputPath = path.join(outputDir, `${env.KEYCLOAK_REALM}.realm.json`);
  const callbackUrl = `${env.API_BASE_URL.replace(/\/$/, '')}/api/v1/auth/callback`;
  const webBaseUrl = env.WEB_BASE_URL.replace(/\/$/, '');
  const adminRealmManagementRoles = ['query-users', 'view-users', 'manage-users', 'view-realm'];

  const realm = {
    realm: env.KEYCLOAK_REALM,
    enabled: true,
    displayName: 'Clínica Digital UFPE',
    sslRequired: 'external',
    passwordPolicy: `length(${env.KEYCLOAK_PASSWORD_MIN_LENGTH})`,
    roles: { realm: realmRoles },
    groups: [
      { name: 'NUTES', realmRoles: ['user'] },
      { name: 'CLINICA', realmRoles: ['user'] },
    ],
    clients: [
      {
        clientId: env.KEYCLOAK_CLIENT_ID,
        name: 'Shell do portal (BFF)',
        description: 'Login do portal. Usado só pela API do shell (KEYCLOAK_CLIENT_ID).',
        enabled: true,
        protocol: 'openid-connect',
        publicClient: false,
        secret: env.KEYCLOAK_CLIENT_SECRET,
        standardFlowEnabled: true,
        directAccessGrantsEnabled: true,
        serviceAccountsEnabled: false,
        redirectUris: [callbackUrl],
        webOrigins: [webBaseUrl],
        baseUrl: env.API_BASE_URL,
        attributes: {
          'pkce.code.challenge.method': 'S256',
          'post.logout.redirect.uris': `${webBaseUrl}/*`,
        },
        protocolMappers: [
          {
            name: 'realm roles in ID token',
            protocol: 'openid-connect',
            protocolMapper: 'oidc-usermodel-realm-role-mapper',
            consentRequired: false,
            config: {
              'claim.name': 'realm_access.roles',
              'jsonType.label': 'String',
              multivalued: 'true',
              'id.token.claim': 'true',
              'access.token.claim': 'false',
              'userinfo.token.claim': 'true',
            },
          },
        ],
      },
      {
        clientId: env.KEYCLOAK_ADMIN_CLIENT_ID,
        name: 'Shell do portal (gestão de usuários)',
        description: 'Service account usada pela API do shell para criar e editar usuários (KEYCLOAK_ADMIN_CLIENT_ID).',
        enabled: true,
        protocol: 'openid-connect',
        publicClient: false,
        secret: env.KEYCLOAK_ADMIN_CLIENT_SECRET,
        standardFlowEnabled: false,
        directAccessGrantsEnabled: false,
        serviceAccountsEnabled: true,
        fullScopeAllowed: false,
        scopeMappings: [
          {
            client: 'realm-management',
            roles: adminRealmManagementRoles,
          },
        ],
      },
    ],
    users: [
      {
        username: `service-account-${env.KEYCLOAK_ADMIN_CLIENT_ID}`,
        enabled: true,
        serviceAccountClientId: env.KEYCLOAK_ADMIN_CLIENT_ID,
        clientRoles: {
          'realm-management': adminRealmManagementRoles,
        },
      },
      ...testUsers.map((user) => ({
        username: user.email,
        email: user.email,
        enabled: true,
        emailVerified: true,
        firstName: user.firstName,
        lastName: user.lastName,
        groups: [`/${user.group}`],
        realmRoles: [user.role],
        credentials: [
          {
            type: 'password',
            value: env.DEV_TEST_USER_PASSWORD,
            temporary: false,
          },
        ],
      })),
    ],
  };

  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(outputPath, `${JSON.stringify(realm, null, 2)}\n`);
  console.log(`Realm do Keycloak renderizado em ${outputPath}`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
