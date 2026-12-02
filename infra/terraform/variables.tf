variable "repo_url" {
  type        = string
  description = "Git repository URL containing apps/api and apps/mobile (must be connected to your Render account)."
}

variable "branch" {
  type        = string
  description = "Git branch to deploy."
  default     = "main"
}

variable "auto_deploy" {
  type        = bool
  description = "Automatically redeploy when commits are pushed to var.branch."
  default     = true
}

variable "region" {
  type        = string
  description = "Render compute region for the API web service (singapore is closest to Sri Lanka)."
  default     = "singapore"

  validation {
    condition     = contains(["oregon", "ohio", "frankfurt", "singapore", "virginia"], var.region)
    error_message = "region must be one of: oregon, ohio, frankfurt, singapore, virginia."
  }
}

variable "api_service_name" {
  type        = string
  description = "Render service name for apps/api (must be globally unique on *.onrender.com)."
  default     = "agrotech-api"
}

variable "api_plan" {
  type        = string
  description = "Render compute plan for apps/api. Use free for $0/month testing (spins down after 15m idle)."
  default     = "free"

  validation {
    condition     = contains(["free", "starter", "standard", "pro", "pro_plus", "pro_max", "pro_ultra"], var.api_plan)
    error_message = "api_plan must be a valid Render web service plan."
  }
}

variable "enable_web" {
  type        = bool
  description = "Whether to also provision a free Render static site for apps/mobile web export."
  default     = true
}

variable "web_service_name" {
  type        = string
  description = "Render static site name for apps/mobile (determines https://<name>.onrender.com)."
  default     = "agrotech-web"
}

variable "cors_origin" {
  type        = string
  description = "Optional comma-separated browser origins allowed by apps/api. Defaults to the static site URL when enable_web is true."
  default     = ""
}

variable "rate_limit_max_requests" {
  type        = number
  description = "Max general /graphql requests per IP per minute."
  default     = 120
}

variable "mongodb_uri" {
  type        = string
  description = "Production MongoDB connection string."
  sensitive   = true
}

variable "crop_mongodb_uri" {
  type        = string
  description = "Optional separate MongoDB connection string for the crops collection."
  default     = ""
  sensitive   = true
}

variable "jwt_secret" {
  type        = string
  description = "Production JWT signing secret (at least 32 characters)."
  sensitive   = true

  validation {
    condition     = length(var.jwt_secret) >= 32
    error_message = "jwt_secret must be at least 32 characters."
  }
}

variable "openweather_api_key" {
  type        = string
  description = "Optional OpenWeather API key for assistant weather forecasts."
  default     = ""
  sensitive   = true
}

variable "tavily_api_key" {
  type        = string
  description = "Optional Tavily API key for assistant web-search fallback."
  default     = ""
  sensitive   = true
}

variable "map_tile_url" {
  type        = string
  description = "Optional custom raster tile URL template for apps/mobile web build."
  default     = ""
}

variable "map_attribution" {
  type        = string
  description = "Optional map tile attribution text for apps/mobile web build."
  default     = ""
}
