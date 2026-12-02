# Free-Tier Terraform Infrastructure (Render + MongoDB Atlas)

This Terraform stack provisions the AgroTech backend (`apps/api`) and optional static web client (`apps/mobile`) on **Render's $0/month free tier** with automatic HTTPS (`*.onrender.com`).

## What Gets Provisioned

- **`render_web_service.api`** (`plan = "free"`, Docker runtime from [`apps/api/Dockerfile`](../../apps/api/Dockerfile)):
  - Public HTTPS endpoint (`https://<api_service_name>.onrender.com/graphql`)
  - Health probe on `/health`
  - Production env vars (`NODE_ENV=production`, `TRUST_PROXY=true`, `MONGODB_URI`, `JWT_SECRET`, optional `CORS_ORIGIN`, `OPENWEATHER_API_KEY`, `TAVILY_API_KEY`)
- **`render_static_site.web`** (when `enable_web = true`):
  - Builds `apps/mobile` static web export (`npx expo export --platform web` → `dist/`)
  - Injects `EXPO_PUBLIC_GRAPHQL_URL` pointing to `render_web_service.api.url/graphql`
  - Configures `/* -> /index.html` rewrite for Expo Router routes

## Prerequisites

1. Push your branch (for example `api-production-readiness` or merged `main`) to GitHub/GitLab and connect the repository in your Render dashboard once so Render has repo access.
2. Install [Terraform](https://developer.hashicorp.com/terraform/install) (`>= 1.5.0`).
3. Create a Render API key and find your Owner ID (`usr-...` or `tea-...`) in Render Account/Team Settings.
4. Prepare your production MongoDB Atlas URI and a fresh 32+ char `JWT_SECRET`:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```

## Usage (PowerShell)

```powershell
cd infra/terraform
Copy-Item terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars with your repo_url, branch, and globally unique service names

$env:RENDER_API_KEY    = "rnd_..."
$env:RENDER_OWNER_ID   = "tea-..."   # or usr-...
$env:TF_VAR_mongodb_uri = "mongodb+srv://..."
$env:TF_VAR_jwt_secret  = "..."

terraform init
terraform plan
terraform apply
```

After `terraform apply`, copy the `graphql_url` output into [`apps/mobile/eas.json`](../../apps/mobile/eas.json) for Android/iOS builds, and ensure MongoDB indexes on your production database:

```powershell
$env:MONGODB_URI = $env:TF_VAR_mongodb_uri
npm --prefix apps/api run db:indexes:prod
```

## Free-Tier Caveats

- **Idle spin-down**: Render free web services sleep after 15 minutes of inactivity; the first request after idle takes ~30–60 seconds to cold-start.
- **Compute limits**: `0.1` CPU, `512 MB` RAM, and `750` free instance hours per workspace per month.
- **Pre-deploy command**: Render free web services do not support `pre_deploy_command`, so run `npm --prefix apps/api run db:indexes:prod` against your production DB manually or from CI when indexes change.
- **MongoDB Atlas Network Access**: Render free services use shared dynamic outbound IPs unless you upgrade to a paid plan/static egress, so factor that into your Atlas Network Access policy while on the free tier.
- **Terraform State**: State is stored locally (`terraform.tfstate`, gitignored). Never commit `.tfstate` or `.tfvars` files containing secrets.
