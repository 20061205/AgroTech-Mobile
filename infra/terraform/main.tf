locals {
  effective_cors_origin = trimspace(var.cors_origin) != "" ? trimspace(var.cors_origin) : (
    var.enable_web ? "https://${var.web_service_name}.onrender.com" : ""
  )

  api_base_env_vars = {
    NODE_ENV = {
      value = "production"
    }
    PORT = {
      value = "4001"
    }
    TRUST_PROXY = {
      value = "true"
    }
    RATE_LIMIT_MAX_REQUESTS = {
      value = tostring(var.rate_limit_max_requests)
    }
    MONGODB_URI = {
      value = var.mongodb_uri
    }
    JWT_SECRET = {
      value = var.jwt_secret
    }
  }

  api_optional_env_vars = merge(
    trimspace(var.crop_mongodb_uri) != "" ? { CROP_MONGODB_URI = { value = var.crop_mongodb_uri } } : {},
    local.effective_cors_origin != "" ? { CORS_ORIGIN = { value = local.effective_cors_origin } } : {},
    trimspace(var.openweather_api_key) != "" ? { OPENWEATHER_API_KEY = { value = var.openweather_api_key } } : {},
    trimspace(var.tavily_api_key) != "" ? { TAVILY_API_KEY = { value = var.tavily_api_key } } : {},
  )

  web_optional_env_vars = merge(
    trimspace(var.map_tile_url) != "" ? { EXPO_PUBLIC_MAP_TILE_URL = { value = var.map_tile_url } } : {},
    trimspace(var.map_attribution) != "" ? { EXPO_PUBLIC_MAP_ATTRIBUTION = { value = var.map_attribution } } : {},
  )
}

resource "render_web_service" "api" {
  name              = var.api_service_name
  plan              = var.api_plan
  region            = var.region
  health_check_path = "/health"

  runtime_source = {
    docker = {
      repo_url        = var.repo_url
      branch          = var.branch
      auto_deploy     = var.auto_deploy
      context         = "./apps/api"
      dockerfile_path = "./apps/api/Dockerfile"
    }
  }

  env_vars = merge(local.api_base_env_vars, local.api_optional_env_vars)
}

resource "render_static_site" "web" {
  count = var.enable_web ? 1 : 0

  name           = var.web_service_name
  repo_url       = var.repo_url
  branch         = var.branch
  auto_deploy    = var.auto_deploy
  root_directory = "apps/mobile"
  build_command  = "npm ci && EXPO_NO_TELEMETRY=1 npx expo export --platform web"
  publish_path   = "dist"

  env_vars = merge(
    {
      EXPO_PUBLIC_GRAPHQL_URL = {
        value = "${render_web_service.api.url}/graphql"
      }
    },
    local.web_optional_env_vars,
  )

  routes = [
    {
      type        = "rewrite"
      source      = "/*"
      destination = "/index.html"
    }
  ]
}
