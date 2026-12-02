# VPS Configuration & Deployment with Ansible

This Ansible playbook configures any fresh **Ubuntu or Debian VPS** over SSH and deploys `apps/api` behind Caddy automatic HTTPS using [`infra/api/compose.yml`](../api/compose.yml).

## What the Playbook Configures

1. **OS hardening**: installs `ufw`, `fail2ban`, `unattended-upgrades`, and `git`; enables `fail2ban` and configures UFW to allow only `22/tcp`, `80/tcp`, `443/tcp`, and `443/udp`.
2. **Docker**: installs Docker Engine and the Docker Compose plugin from Docker's official apt repository.
3. **App & Secrets**: clones/updates `AgroTech-Mobile` into `/opt/agrotech`, writes `apps/api/.env` (`0600`, `no_log: true`) and `infra/api/.env` (`API_DOMAIN`).
4. **Deploy & Verify**: runs `docker compose up -d --build --remove-orphans`, ensures MongoDB indexes (`node dist/ensure-indexes.js`), and verifies `https://<api_domain>/health` and `/ready` return `200`.

## Prerequisites

- An Ubuntu or Debian VPS with SSH access (sudo-capable user).
- A DNS `A` (and optional `AAAA`) record pointing `api.yourdomain.com` to your VPS public IP.
- Ansible installed on a POSIX control machine (on Windows, run from **WSL2 Ubuntu**):

  ```bash
  sudo apt update && sudo apt install -y ansible
  ansible-galaxy collection install -r requirements.yml
  ```

## Setup and Run

```bash
cd infra/ansible

# 1. Configure your VPS host
cp inventory.example.ini inventory.ini
# Edit inventory.ini with your VPS IP, SSH user, and private key path

# 2. Configure non-secret variables
cp group_vars/all.example.yml group_vars/all.yml
# Edit group_vars/all.yml (set api_domain, git_branch, cors_origin, etc.)

# 3. Store secrets encrypted with Ansible Vault
ansible-vault create group_vars/vault.yml
```

Add your secrets inside `group_vars/vault.yml`:

```yaml
mongodb_uri: "mongodb+srv://<prod-user>:<password>@cluster0.6zpf4lt.mongodb.net/agrotech_prod?retryWrites=true&w=majority"
jwt_secret: "<paste-48-byte-secret>"
# Optional:
# crop_mongodb_uri: ""
# openweather_api_key: ""
# tavily_api_key: ""
```

Run the playbook (initial setup and future redeploys/updates):

```bash
ansible-playbook playbook.yml --ask-vault-pass
```

## MongoDB Atlas Lock-Down

Because your VPS has a fixed public IP, add that **single VPS IP** to MongoDB Atlas **Network Access** and remove `0.0.0.0/0`.
