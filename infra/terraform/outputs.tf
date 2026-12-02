output "api_base_url" {
  description = "Public HTTPS base URL of the GraphQL API service."
  value       = render_web_service.api.url
}

output "graphql_url" {
  description = "Public HTTPS GraphQL endpoint for EXPO_PUBLIC_GRAPHQL_URL."
  value       = "${render_web_service.api.url}/graphql"
}

output "health_url" {
  description = "Liveness probe URL."
  value       = "${render_web_service.api.url}/health"
}

output "readiness_url" {
  description = "MongoDB readiness probe URL."
  value       = "${render_web_service.api.url}/ready"
}

output "web_url" {
  description = "Public HTTPS URL of the static Expo web app (null when enable_web is false)."
  value       = var.enable_web ? render_static_site.web[0].url : null
}
