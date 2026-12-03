# Visão Geral da Arquitetura da Clínica Digital UFPE

O **Shell** da Clínica Digital UFPE é a aplicação hospedeira e a base
pedagógica da plataforma. Ele ensina padrões profissionais de engenharia de
software, segurança de identidade (OIDC/Keycloak), tipagem ponta a ponta e
separação de responsabilidades. Os domínios funcionais são MFEs independentes;
consulte o [catálogo de módulos](module-catalog.md) e o
[ADR-007](decisions/ADR-007-independent-mfe-modules.md).

## Cadastro no frontend (KAN-80 e KAN-81)

A rota pública `/cadastro` permite solicitar os perfis de paciente, clínica,
profissional administrativo, profissional de saúde e estudante/estagiário.
Todos os formulários seguem **dados pessoais → formas de contato → endereço**,
com uma etapa específica para cada perfil. No cadastro de paciente, a interface consulta o ViaCEP e permite preencher a rua manualmente. A revisão
solicita uma senha e sua confirmação; a senha é provisionada no Keycloak e não
é persistida no PostgreSQL.

Pacientes recebem acesso após o cadastro. Solicitações de clínica e equipe são
persistidas como pendentes, com a identidade desativada e sem papel profissional,
até aprovação de um Administrador em Gerenciamento de Usuários. Os dados
específicos são armazenados em `ClinicProfile`, `AdministrativeProfile`,
`HealthProfessionalProfile`, `StudentProfile` e `PatientProfile`. O estado do
formulário permanece somente na memória até o envio.

## 0. Topologia do Shell e dos MFEs

```mermaid
flowchart LR
    Browser["Navegador"]
    Shell["Shell\n5173 / API 3000"]
    Agenda["Agenda\n5174 / API 3001"]
    Estoque["Estoque\n5175 / API 3002"]
    BPA["Produção e BPA\n5176 / API 3003"]
    Indicadores["Gestão e indicadores\n5177 / API 3004"]
    Prontuario["Prontuário\n5178 / API 3005"]
    Formularios["Fichas Clínicas\n5180 / API 3010"]
    Telessaude["Telessaúde\n5181 / API 3011"]

    Demo["Demonstração · frontend 5179"]

    Browser --> Shell
    Shell --> Demo
    Shell --> Agenda
    Shell --> Estoque
    Shell --> BPA
    Shell --> Indicadores
    Shell --> Prontuario
    Shell --> Formularios
    Shell --> Telessaude
```

Cada MFE é desenvolvido e testado isoladamente. O Shell compõe a experiência,
mas não replica as regras de negócio dos módulos.

---

## 🏗️ 1. Topologia do Sistema

```mermaid
flowchart TD
    subgraph Cliente["Navegador do Usuário"]
        SPA["React SPA (Vite + TanStack Query)"]
    end

    subgraph BackendBFF["Backend for Frontend (NestJS)"]
        API["API REST (/api/v1)"]
        AUTH["Auth Controller (OIDC + Sessões)"]
        OBS["Observabilidade (Logs, RequestId, Health)"]
    end

    subgraph Infraestrutura["Infraestrutura de Dados & Identidade"]
        PG[("PostgreSQL\n(Perfis e sessões)")]
        KC["Keycloak IdP\n(Realm Clínica Digital / OIDC)"]
    end

    CEP["ViaCEP"]
    SPA -->|"Consulta de CEP do paciente via HTTPS"| CEP
    SPA <-->|"Cookies HttpOnly\n(appstart_session)"| BackendBFF
    AUTH <-->|"Login direto ou OIDC com PKCE"| KC
    API <-->|"Prisma ORM"| PG
```

---

## 🔐 2. Fluxo de Autenticação OIDC e Sessão BFF

```mermaid
sequenceDiagram
    autonumber
    actor User as Usuário
    participant Web as React Web (apps/web)
    participant API as NestJS BFF (apps/api)
    participant KC as Keycloak IdP
    participant DB as PostgreSQL (Prisma)

    alt Login pelo formulário
        User->>Web: Informa usuário e senha
        Web->>API: POST /api/v1/auth/login
        API->>KC: Valida as credenciais
        KC-->>API: Retorna a identidade autenticada
    else Login federado por redirecionamento
        Web->>API: GET /api/v1/auth/login?returnTo=/
        API-->>Web: Redireciona ao Keycloak com state e desafio PKCE
        User->>KC: Autentica no provedor
        KC-->>Web: Redireciona ao callback
        Web->>API: GET /api/v1/auth/callback com code e state
        API->>KC: Troca o código usando o verificador PKCE
        KC-->>API: Retorna tokens
    end
    API->>DB: Sincroniza UserProfile e cria Session opaca
    API-->>Web: Define Cookie HttpOnly (appstart_session)
    Web->>API: GET /api/v1/auth/me (Cookie incluso)
    API-->>Web: Retorna dados seguros do perfil (id, name, email, role)
```

---

## 🗄️ 3. Modelo de Dados Relacional (ER)

O diagrama resume as entidades e os principais atributos. A lista completa está no [schema Prisma](../apps/api/prisma/schema.prisma).

```mermaid
erDiagram
    UserProfile ||--o{ Session : "possui"
    UserProfile ||--o| PatientProfile : "dados do paciente"
    UserProfile ||--o| ClinicProfile : "dados da clínica"
    UserProfile ||--o| AdministrativeProfile : "dados administrativos"
    UserProfile ||--o| HealthProfessionalProfile : "dados profissionais"
    UserProfile ||--o| StudentProfile : "dados acadêmicos"

    UserProfile {
        uuid id PK
        string keycloakUserId UK
        string name
        string email UK
        string postalCode
        string street
        string houseNumber
        string addressComplement
        enum roleSnapshot "papel efetivo"
        enum requestedRole "papel aguardando aprovação"
        boolean isActiveLocal
        datetime createdAt
        datetime updatedAt
    }

    PatientProfile {
        uuid id PK
        uuid userProfileId FK
        string cns UK
        string gender
        string race
        string bloodType
        string allergies
        string healthConditions
        string emergencyName
        string emergencyPhone
    }

    ClinicProfile {
        uuid id PK
        uuid userProfileId FK
        string tradeName
        string cnpj UK
        string cnes UK
        enum facilityType
        string specialties
    }

    AdministrativeProfile {
        uuid id PK
        uuid userProfileId FK
        enum sector
        string roleTitle
        string registration UK
        enum shift
    }

    HealthProfessionalProfile {
        uuid id PK
        uuid userProfileId FK
        string professionalCouncil
        string councilRegistration
        string specialties
    }

    StudentProfile {
        uuid id PK
        uuid userProfileId FK
        string institution
        string course
        string academicRegistration
        string period
        string supervisor
        string weeklyHours
    }

    Session {
        uuid id PK
        string tokenHash UK
        uuid userProfileId FK
        string keycloakSubject
        datetime expiresAt
        datetime lastUsedAt
        datetime createdAt
    }

```

---

## 📋 4. Catálogo Canônico de Endpoints da API

| Método | Endpoint | Proteção | Papel Mínimo | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/health/live` | Público | - | Verificação de processo vivo (*liveness*) |
| `GET` | `/health/ready` | Público | - | Verificação de prontidão com banco (*readiness*) |
| `POST` | `/api/v1/auth/login` | Público, com verificação de origem | - | Autentica pelo formulário e cria sessão local |
| `GET` | `/api/v1/auth/login` | Público | - | Inicia fluxo OIDC no Keycloak |
| `GET` | `/api/v1/auth/callback` | Público | - | Processa retorno do Keycloak e emite sessão |
| `GET` | `/api/v1/auth/me` | Sessão | `USER` | Consulta perfil e sessão ativa do usuário |
| `GET` | `/api/v1/auth/account` | Sessão | `USER` | Redireciona para o Console de Conta do Keycloak |
| `POST` | `/api/v1/auth/logout` | Sessão + CSRF | `USER` | Revoga a sessão local ativa |
| `POST` | `/api/v1/auth/logout-all` | Sessão + CSRF | `USER` | Revoga todas as sessões do usuário |
| `GET` | `/api/v1/admin/access-check` | Sessão | `ADMIN` | Verificação de privilégios administrativos |
| `GET` | `/api/v1/users` | Sessão | `ADMIN` | Listagem paginada e filtrada de usuários |
| `POST` | `/api/v1/users` | Sessão + CSRF | `ADMIN` | Provisiona novo usuário no Keycloak |
| `POST` | `/api/v1/users/registrations` | Público | - | Cria conta de paciente ou solicita perfil sujeito à aprovação |
| `GET` | `/api/v1/users/students` | Sessão | `ADMIN` | Lista estudantes e estagiários |
| `GET` | `/api/v1/users/students/:id` | Sessão | `ADMIN` ou `ESTUDANTE` | Estudantes consultam apenas o próprio cadastro |
| `GET` | `/api/v1/users/:id` | Sessão | `ADMIN` | Detalhes de um usuário específico |
| `PATCH` | `/api/v1/users/:id` | Sessão + CSRF | `ADMIN` | Atualiza dados de um usuário |
| `PATCH` | `/api/v1/users/:id/status` | Sessão + CSRF | `ADMIN` | Ativa ou desativa um usuário |
| `POST` | `/api/v1/users/:id/approve` | Sessão + CSRF | `ADMIN` | Aprova a solicitação e libera o papel profissional |
| `PATCH` | `/api/v1/users/me` | Sessão + CSRF | `USER` | Autoatendimento de perfil (nome) |
| `POST` | `/api/v1/users/administrative` | Sessão + CSRF | `ADMIN` ou `CLINICA` | Registra profissional administrativo para aprovação |
| `GET` | `/api/v1/users/administrative` | Sessão | `ADMIN` ou `CLINICA` | Lista profissionais administrativos |
| `GET` | `/api/v1/users/administrative/:id` | Sessão | `ADMIN`, `CLINICA` ou `ADMINISTRATIVO` | Detalha perfil administrativo |
| `POST` | `/api/v1/users/clinics` | Sessão + CSRF | `ADMIN` | Registra clínica para aprovação |

---

## ⚙️ 5. Diferenças entre Desenvolvimento e Produção

| Aspecto | Ambiente de Desenvolvimento (`development`) | Ambiente de Produção (`production`) |
| :--- | :--- | :--- |
| **Formato de Logs** | Colorido e legível no terminal (`NestLogger`) | JSON Estruturado com `requestId`, `timestamp` e `level` |
| **Segredos e Credenciais** | Valores padrão documentados no `.env.example` | Variáveis injetadas via Vault, KMS ou CI/CD secrets |
| **Cookies de Sessão** | `Secure: false` (para suporte a `http://localhost`) | `Secure: true` (estritamente sobre conexões HTTPS) |
| **Swagger UI** | Habilitado em `/api/v1/docs` | Desabilitado por padrão. Pode ser habilitado por configuração |
| **Banco de Dados** | Docker Compose local com seed (`pnpm db:seed`) | PostgreSQL gerenciado com backups e migrations via pipeline |
| **Keycloak** | Instância local Docker na porta `8080` com realm importado | IdP corporativo de alta disponibilidade com TLS |
