# Colocando o Habit Sphere no ar

Guia para publicar em um servidor próprio (VPS) com HTTPS. Para o uso pessoal e entre amigos, uma VPS pequena (1 a 2 GB de RAM) basta.

> O que o projeto já faz por você: HTTPS automático, cabeçalhos de segurança, limite de tentativas, senhas protegidas e banco fechado para a internet. O que depende de você: manter o servidor atualizado, fazer backup e cuidar dos dados dos seus amigos (veja "Dados pessoais" no fim).

## 1. Antes de começar

- Uma VPS com Linux (Ubuntu 24.04 LTS, por exemplo) e acesso por SSH.
- Um domínio (ou subdomínio) cujo DNS aponte para o IP da VPS (registro **A**; **AAAA** se tiver IPv6).
- Um serviço de e-mail (SMTP) para o "esqueci minha senha". Sem ele, ninguém consegue redefinir a senha em produção.

## 2. Preparar o servidor

```bash
# SSH só por chave: copie sua chave pública (ssh-copy-id) ANTES de desligar a senha
sudo sed -i 's/^#\?PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config
sudo systemctl restart ssh

# Firewall: só SSH, HTTP e HTTPS
sudo ufw default deny incoming && sudo ufw default allow outgoing
sudo ufw allow OpenSSH && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp
sudo ufw enable

# Atualizações de segurança automáticas
sudo apt update && sudo apt install -y unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades

# Docker (https://docs.docker.com/engine/install/ubuntu/)
```

Atenção: o Docker publica portas pulando o `ufw`. Por isso o compose de produção só publica 80 e 443 (no Caddy) e mantém MySQL, Redis e API na rede interna. Não adicione `ports:` a esses serviços.

## 3. Baixar o projeto e configurar

```bash
git clone <endereço do seu repositório> Habit-Sphere && cd Habit-Sphere
cp .env.example .env
nano .env
```

Preencha no `.env`:

| Variável | O que colocar |
|---|---|
| `DOMAIN` | `habit.seudominio.com` (sem `https://`) |
| `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD` | senhas longas e diferentes (`openssl rand -hex 16`) |
| `JWT_SECRET` | `openssl rand -hex 32` |
| `SMTP_URL`, `MAIL_FROM` | dados do seu provedor de e-mail |

Proteja o arquivo: `chmod 600 .env`. Ele nunca vai para o Git (já está no `.gitignore`).

## 4. Subir

```bash
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f caddy backend
```

Na primeira vez o Caddy pede o certificado ao Let's Encrypt (leva alguns segundos; o DNS precisa já estar apontando). Abra `https://seu-dominio`. As migrações do banco rodam sozinhas ao iniciar a API.

**Não rode `npm run seed` em produção.** Ele cria um usuário de demonstração com senha pública (a API recusa rodar o seed quando `NODE_ENV=production`).

Se você quer que **só os amigos** criem conta, uma opção simples é subir, criar as contas e depois, se quiser fechar, avisar para não divulgar o endereço. O cadastro hoje é aberto, mas limitado a 10 tentativas por hora por IP.

## 5. Backup

```bash
./scripts/backup.sh                  # cria backups/habit_sphere-AAAAMMDD-HHMMSS.sql.gz
crontab -e                           # e agende todo dia às 03:30:
# 30 3 * * * cd /home/usuario/Habit-Sphere && ./scripts/backup.sh >> backups/backup.log 2>&1
```

Copie a pasta `backups/` para outro lugar (seu computador, outro servidor, armazenamento na nuvem). Backup só no mesmo disco da VPS não protege se o disco for perdido. **Teste a restauração** ao menos uma vez:

```bash
./scripts/restore.sh backups/habit_sphere-AAAAMMDD-HHMMSS.sql.gz
```

## 6. Atualizar

```bash
git pull
./scripts/backup.sh                                   # sempre antes de atualizar
docker compose -f docker-compose.prod.yml up -d --build
docker image prune -f
```

O Dependabot abre pull requests semanais com atualizações de dependências; leia, rode os testes (o CI faz isso) e aceite.

## 7. Conferir depois de subir

- `https://seu-dominio` abre com cadeado e o "esqueci minha senha" entrega o e-mail.
- `sudo ss -tlnp` mostra só 22, 80 e 443 escutando para fora (3306 e 6379 não aparecem).
- Teste o endereço em <https://securityheaders.com> e <https://www.ssllabs.com/ssltest/>.
- `docker compose -f docker-compose.prod.yml logs backend` não mostra erros de configuração.

## 8. Limites conhecidos (por enquanto)

- O token de login fica no `localStorage` do navegador. A CSP restritiva reduz o risco de XSS, mas não o elimina; mover para cookie `HttpOnly` é uma evolução possível.
- Não há verificação de e-mail no cadastro nem autenticação em dois fatores.
- Cadastro aberto: qualquer pessoa com o endereço cria conta.
- Sem monitoramento nem alertas; olhe os logs de vez em quando.

## 9. Dados pessoais (LGPD)

O app guarda dados de saúde (medicamentos, sono, hábitos), que a LGPD trata como dado sensível. Para uso pessoal com amigos, combine claramente com eles o que é guardado, quem vê (só você, como administrador do servidor, tem acesso técnico) e como pedir exclusão (a tela Configurações já permite exportar e apagar a conta). Se for abrir ao público, será preciso ao menos: política de privacidade e termos de uso, base legal e consentimento para dados de saúde, um contato do responsável e um plano para avisar incidentes. Isto não é aconselhamento jurídico; vale consultar um profissional antes de abrir.
