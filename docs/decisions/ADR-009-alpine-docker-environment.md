# ADR-009 — Padronizar o ambiente da API e da aplicação web com imagens Alpine

**Tipo:** Decisão de infraestrutura  
**Status:** Aceita  
**Data da decisão:** 23/11/2026

## Contexto

Tivemos dificuldade para executar o projeto no Linux. Precisávamos tornar o ambiente mais previsível entre as máquinas da equipe e reduzir a quantidade de dependências que cada integrante teria de configurar localmente.

## Decisão

Criamos um Dockerfile para a API e outro para a aplicação web. Os arquivos definem as imagens de base, os pacotes de sistema e os passos de instalação e compilação. Em ambos, o pnpm instala as dependências do projeto a partir do arquivo de versões travadas.

- **API:** usamos Node.js 24 sobre Alpine Linux e instalamos OpenSSL e libc6-compat na imagem. Durante a construção, geramos o cliente Prisma e compilamos a API. Na inicialização, o contêiner aplica as migrações antes de iniciar o serviço.
- **Aplicação web:** compilamos o frontend com Node.js 24 sobre Alpine e libc6-compat. Copiamos os arquivos gerados para uma imagem Nginx 1.27 sobre Alpine, que os serve ao navegador.

## Consequências

A equipe pode construir e executar as aplicações com o ambiente definido no repositório. Isso reduz a dependência das versões de Node.js e das bibliotecas instaladas na máquina de cada integrante. Em contrapartida, cada máquina precisa de um ambiente Docker funcional, e mudanças nas dependências exigem reconstruir as imagens.

## Implementação

- [Dockerfile da API](../../apps/api/Dockerfile)
- [Dockerfile da aplicação web](../../apps/web/Dockerfile)
