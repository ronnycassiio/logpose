# Implantação no EasyPanel

Crie um projeto dedicado, adicione um serviço Compose e selecione o arquivo
`compose.easypanel.yml` no repositório e na revisão que será implantada.

Em um terminal Linux autenticado da VPS, execute
`sudo sh deploy/easypanel/provision.sh` uma vez para gerar os segredos em
`/etc/easypanel/projects/logpose/app/private`. O script preserva os segredos de uma instalação existente.
Os arquivos são lidos como variáveis de ambiente pelo Docker Compose.

O domínio HTTPS aponta para o serviço `app` na porta interna `8000`.
O PostgreSQL usa a rede interna e o volume `pgdata`. Guarde a chave de
criptografia do aplicativo junto ao plano de recuperação do banco, em local
privado; sem ela as credenciais salvas não podem ser recuperadas. Não
publique a porta 5432.

No primeiro acesso, crie o proprietário usando o `LOGPOSE_SETUP_TOKEN` do
arquivo privado `/etc/easypanel/projects/logpose/app/private/app.env`. O cadastro inicial só funciona enquanto
o banco não contém um proprietário ou outro usuário configurado.

Cada webhook usa um endereço HTTPS que contém seu token de entrega. Compartilhe
esse endereço apenas com o sistema remetente. Os endereços antigos não recebem
eventos. Em Plataformas, use o botão de cópia para gerar o token de um endpoint
antigo e depois copie o novo endereço para cadastrar no provedor. O modo de teste
continua usando dados fictícios no navegador.
